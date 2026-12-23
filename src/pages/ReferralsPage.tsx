import { useMemo, useRef, useState } from "react";
import { CircleAlert, CircleCheck, CircleX, Send, ShieldCheck, Stethoscope, UserRoundPlus } from "lucide-react";
import { EmergencyOverview } from "@/components/EmergencyOverview";
import { PatientBanner } from "@/components/PatientBanner";
import { SectionView } from "@/components/SectionView";
import { visibleSections } from "@/components/SummaryView";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Json } from "@/fhir/read";
import { summarize } from "@/fhir/summary";
import {
  buildEtocReferralBundle,
  extractReferralMeta,
  FAILING_DEMO_FORM,
  loadReferralQueue,
  saveReferralQueue,
  VALID_DEMO_FORM,
  type QueueStatus,
  type ReferralForm,
  type ReferralPriority,
  type ReferralQueueItem,
} from "@/etoc/referral";
import { loadValidatorUrl, saveValidatorUrl, validateBundle, type ValidationResult } from "@/validation/client";

type Tab = "gp" | "queue";

// Public demo of fhir-isik-mii-validator: synthetic data only.
const HOSTED_VALIDATOR_URL = "https://yptqctlpf66hmcpweakkzmdz2e0zrxqy.lambda-url.eu-north-1.on.aws";

const STATUS_LABEL: Record<QueueStatus, string> = {
  received: "New",
  accepted: "Accepted",
  scheduled: "Scheduled",
};

// shortcut: referral workflow chrome is English-only (embedded patient summary follows i18n); localize if shipped beyond the demo.
export function ReferralsPage() {
  const [tab, setTab] = useState<Tab>("gp");
  const [form, setForm] = useState<ReferralForm>(FAILING_DEMO_FORM);
  const [validatorUrl, setValidatorUrl] = useState(() => loadValidatorUrl() || HOSTED_VALIDATOR_URL);
  const [busy, setBusy] = useState(false);
  const [validation, setValidation] = useState<ValidationResult>();
  const [validatedBundle, setValidatedBundle] = useState<Json>();
  const [sentId, setSentId] = useState<string>();
  const [queue, setQueue] = useState<ReferralQueueItem[]>(loadReferralQueue);
  const [selectedId, setSelectedId] = useState<string>(() => queue[0]?.id ?? "");
  // Invalidates in-flight validation responses when the user edits the form or starts a new check.
  const ticket = useRef(0);

  const resetValidation = () => {
    ticket.current += 1;
    setBusy(false);
    setValidation(undefined);
    setValidatedBundle(undefined);
    setSentId(undefined);
  };

  const setField = <K extends keyof ReferralForm>(key: K, value: ReferralForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    resetValidation();
  };

  const loadPreset = (preset: ReferralForm) => {
    setForm(preset);
    resetValidation();
  };

  const report = validation?.ok ? validation.report : undefined;
  const placerIdFlagged = Boolean(
    report &&
      !report.valid &&
      report.issues.some(
        (i) => (i.severity === "error" || i.severity === "fatal") && /identifier|placerOrderIdentifier/i.test(i.message + " " + (i.path ?? "")),
      ),
  );

  const runValidation = async () => {
    const mine = ++ticket.current;
    setBusy(true);
    setValidation(undefined);
    setValidatedBundle(undefined);
    setSentId(undefined);
    // Not remembered: the summary page shares this setting and can hold uploaded files, so it stays opt-in.
    if (validatorUrl !== HOSTED_VALIDATOR_URL) saveValidatorUrl(validatorUrl);
    const bundle = buildEtocReferralBundle(form);
    const res = await validateBundle(validatorUrl, bundle);
    if (mine !== ticket.current) return;
    setValidation(res);
    setValidatedBundle(res.ok && res.report.valid ? bundle : undefined);
    setBusy(false);
  };

  const sendReferral = () => {
    if (!report?.valid || !validatedBundle || sentId) return;
    const id = `ref-${crypto.randomUUID().slice(0, 8)}`;
    const item: ReferralQueueItem = {
      id,
      createdAt: new Date().toISOString(),
      status: "received",
      bundle: validatedBundle,
      report,
    };
    const next = [item, ...queue];
    setQueue(next);
    saveReferralQueue(next);
    setSelectedId(id);
    setSentId(id);
  };

  const setItemStatus = (id: string, status: QueueStatus) => {
    const next = queue.map((item) => (item.id === id ? { ...item, status } : item));
    setQueue(next);
    saveReferralQueue(next);
  };

  const selected = queue.find((q) => q.id === selectedId) ?? queue[0];
  const selectedMeta = useMemo(() => (selected ? extractReferralMeta(selected.bundle) : undefined), [selected]);
  const selectedSummary = useMemo(() => (selected ? summarize(selected.bundle) : undefined), [selected]);
  const summaryKeys = useMemo(() => (selectedSummary ? visibleSections(selectedSummary) : []), [selectedSummary]);

  const inputCls = "w-full rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-sm";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <h1 className="text-xl font-semibold">CH eTOC Referrals</h1>
          <p className="text-sm text-muted">
            Create a synthetic CH eTOC referral, validate it against the bundled CH eTOC 3.0.1 profiles, and open it in the specialist work queue.
          </p>
        </div>
        <div className="flex gap-2" role="tablist" aria-label="Referral workflow">
          <Button
            variant={tab === "gp" ? "primary" : "outline"}
            size="sm"
            role="tab"
            aria-selected={tab === "gp"}
            onClick={() => setTab("gp")}
            data-testid="tab-gp"
          >
            <UserRoundPlus aria-hidden="true" className="size-4" />
            GP: New Referral
          </Button>
          <Button
            variant={tab === "queue" ? "primary" : "outline"}
            size="sm"
            role="tab"
            aria-selected={tab === "queue"}
            onClick={() => setTab("queue")}
            data-testid="tab-queue"
          >
            <Stethoscope aria-hidden="true" className="size-4" />
            Specialist Queue ({queue.length})
          </Button>
        </div>
      </div>

      {tab === "gp" && (
        <div className="space-y-5" role="tabpanel">
          <p className="text-sm text-muted">
            Validating sends the form to the validator below. The default is a public demo: enter synthetic data only. Its first check after a quiet period takes about a minute.
          </p>
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-line bg-surface p-4">
            <label className="min-w-64 grow">
              <span className="block text-xs text-muted">CH eTOC Validator URL (fhir-isik-mii-validator)</span>
              <input
                type="url"
                value={validatorUrl}
                onChange={(e) => setValidatorUrl(e.target.value)}
                className="mt-1 w-full rounded-md border border-line-strong bg-surface px-2.5 py-1.5 font-mono text-sm"
                data-testid="validator-url"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => loadPreset(FAILING_DEMO_FORM)} data-testid="preset-failing">
                Load failing demo (missing Placer Order ID)
              </Button>
              <Button variant="outline" size="sm" onClick={() => loadPreset(VALID_DEMO_FORM)} data-testid="preset-valid">
                Load valid template
              </Button>
            </div>
          </div>

          <form
            className="grid gap-4 rounded-lg border border-line bg-surface p-4 sm:grid-cols-2"
            onSubmit={(e) => { e.preventDefault(); void runValidation(); }}
          >
            <label>
              <span className="block text-xs text-muted">Patient given name</span>
              <input className={inputCls} value={form.patientGiven} onChange={(e) => setField("patientGiven", e.target.value)} />
            </label>
            <label>
              <span className="block text-xs text-muted">Patient family name</span>
              <input className={inputCls} value={form.patientFamily} onChange={(e) => setField("patientFamily", e.target.value)} />
            </label>
            <label>
              <span className="block text-xs text-muted">Birth date</span>
              <input type="date" className={inputCls} value={form.patientBirthDate} onChange={(e) => setField("patientBirthDate", e.target.value)} />
            </label>
            <label>
              <span className="block text-xs text-muted">Gender</span>
              <select className={inputCls} value={form.patientGender} onChange={(e) => setField("patientGender", e.target.value as ReferralForm["patientGender"])}>
                <option value="female">female</option>
                <option value="male">male</option>
                <option value="other">other</option>
                <option value="unknown">unknown</option>
              </select>
            </label>

            <label>
              <span className="block text-xs text-muted">Referring GP</span>
              <input className={inputCls} value={form.gpName} onChange={(e) => setField("gpName", e.target.value)} />
            </label>
            <label>
              <span className="block text-xs text-muted">GP Practice</span>
              <input className={inputCls} value={form.gpClinic} onChange={(e) => setField("gpClinic", e.target.value)} />
            </label>

            <label>
              <span className="block text-xs text-muted">Receiving Specialist</span>
              <input className={inputCls} value={form.specialistName} onChange={(e) => setField("specialistName", e.target.value)} />
            </label>
            <label>
              <span className="block text-xs text-muted">Receiving Clinic / Department</span>
              <input className={inputCls} value={form.specialistOrg} onChange={(e) => setField("specialistOrg", e.target.value)} />
            </label>

            <label className="sm:col-span-2">
              <span className="flex items-center gap-2 text-xs text-muted">
                <span>Placer Order ID (ServiceRequest.identifier:placerOrderIdentifier — required by CH eTOC)</span>
                {placerIdFlagged && <Badge variant="accent" data-testid="placer-id-flagged">Flagged by validator</Badge>}
              </span>
              <input
                className={placerIdFlagged ? "mt-1 w-full rounded-md border-2 border-red-600 bg-surface px-2.5 py-1.5 font-mono text-sm" : `${inputCls} mt-1 font-mono`}
                placeholder="e.g. REF-2026-001"
                value={form.placerOrderId}
                onChange={(e) => setField("placerOrderId", e.target.value)}
                data-testid="input-placer-id"
              />
            </label>

            <label className="sm:col-span-2">
              <span className="block text-xs text-muted">Requested Service (ServiceRequest.code)</span>
              <input
                className={`${inputCls} mt-1`}
                placeholder="e.g. Cardiology evaluation for exertional chest pain"
                value={form.serviceRequestText}
                onChange={(e) => setField("serviceRequestText", e.target.value)}
                data-testid="input-service-request"
              />
            </label>

            <label>
              <span className="block text-xs text-muted">Clinical Reason (ServiceRequest.reasonCode)</span>
              <input className={inputCls} value={form.reasonText} onChange={(e) => setField("reasonText", e.target.value)} />
            </label>
            <label>
              <span className="block text-xs text-muted">Priority</span>
              <select className={inputCls} value={form.priority} onChange={(e) => setField("priority", e.target.value as ReferralPriority)}>
                <option value="routine">routine</option>
                <option value="urgent">urgent</option>
                <option value="asap">asap</option>
                <option value="stat">stat</option>
              </select>
            </label>

            <label>
              <span className="block text-xs text-muted">Primary Diagnosis (Condition)</span>
              <input className={inputCls} value={form.primaryDiagnosis} onChange={(e) => setField("primaryDiagnosis", e.target.value)} />
            </label>
            <label>
              <span className="block text-xs text-muted">Allergy (AllergyIntolerance)</span>
              <input className={inputCls} value={form.allergyText} onChange={(e) => setField("allergyText", e.target.value)} />
            </label>

            <label className="sm:col-span-2">
              <span className="block text-xs text-muted">Current Medication (MedicationStatement)</span>
              <input className={inputCls} value={form.medicationText} onChange={(e) => setField("medicationText", e.target.value)} />
            </label>

            <label className="sm:col-span-2">
              <span className="block text-xs text-muted">Clinical Note</span>
              <textarea rows={2} className={inputCls} value={form.note} onChange={(e) => setField("note", e.target.value)} />
            </label>

            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <Button type="submit" disabled={busy || !validatorUrl.trim()} data-testid="btn-validate">
                <ShieldCheck aria-hidden="true" className="size-4" />
                {busy ? "Validating…" : "Validate against CH eTOC"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!report?.valid || !validatedBundle || Boolean(sentId)}
                onClick={sendReferral}
                data-testid="btn-send"
              >
                <Send aria-hidden="true" className="size-4" />
                {sentId ? "Sent" : "Send to Specialist Queue"}
              </Button>
            </div>
          </form>

          {validation && !validation.ok && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-line-strong bg-surface p-4 text-sm">
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>Validator request failed ({validation.error}): {validation.detail ?? "Make sure fhir-isik-mii-validator is running with CORS enabled."}</span>
            </div>
          )}

          {report && (
            <section className="rounded-lg border border-line bg-surface p-4 text-sm" data-testid="referral-validation-report">
              <p className="flex items-center gap-2 font-medium">
                {report.valid ? <CircleCheck aria-hidden="true" className="size-4 text-emerald-700" /> : <CircleX aria-hidden="true" className="size-4 text-red-700" />}
                <span>{report.valid ? "Valid CH eTOC Document Bundle" : "CH eTOC Validation Failed"}</span>
                <span className="font-normal text-muted">
                  ({(report.counts.error ?? 0) + (report.counts.fatal ?? 0)} errors, {report.counts.warning ?? 0} warnings)
                </span>
              </p>
              {report.issues.filter((i) => i.severity === "error" || i.severity === "fatal").length > 0 && (
                <ul className="mt-2 space-y-1.5 border-t border-line pt-2">
                  {report.issues
                    .filter((i) => i.severity === "error" || i.severity === "fatal")
                    .map((i, idx) => (
                      <li key={idx} className="text-red-800">
                        <span className="font-medium">{i.severity}</span>
                        {i.path && <span className="font-mono text-xs text-muted"> · {i.path}</span>}
                        <div>{i.message}</div>
                      </li>
                    ))}
                </ul>
              )}
            </section>
          )}

          {sentId && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-700/40 bg-emerald-50/50 p-4 text-sm" data-testid="sent-banner">
              <span>Referral validated and delivered to the Specialist Work Queue.</span>
              <Button size="sm" onClick={() => setTab("queue")} data-testid="btn-open-queue">
                Open Specialist Queue
              </Button>
            </div>
          )}
        </div>
      )}

      {tab === "queue" && (
        <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]" role="tabpanel">
          <aside className="space-y-2" aria-label="Incoming referrals">
            {queue.map((item) => {
              const meta = extractReferralMeta(item.bundle);
              const active = selected?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full rounded-lg border p-3 text-left transition ${active ? "border-accent bg-surface ring-1 ring-accent" : "border-line bg-surface hover:bg-quiet"}`}
                  data-testid={`queue-item-${item.id}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{meta.patientName}</span>
                    <Badge variant={item.status === "received" ? "accent" : "neutral"}>{STATUS_LABEL[item.status]}</Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-ink">{meta.serviceRequestText}</p>
                  <p className="mt-1 text-xs text-muted">
                    {meta.priority.toUpperCase()} · {meta.gpLabel}
                  </p>
                </button>
              );
            })}
          </aside>

          {selected && selectedMeta && selectedSummary && (
            <div className="space-y-4" data-testid="queue-detail">
              <section className="rounded-lg border border-line bg-surface p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold">{selectedMeta.serviceRequestText}</h2>
                      <Badge variant="accent">{selectedMeta.priority.toUpperCase()}</Badge>
                      {selected.report?.valid && <Badge variant="neutral">CH eTOC Valid</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      From <span className="text-ink">{selectedMeta.gpLabel}</span> → <span className="text-ink">{selectedMeta.specialistLabel}</span>
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant={selected.status === "accepted" ? "primary" : "outline"} onClick={() => setItemStatus(selected.id, "accepted")}>
                      Accept
                    </Button>
                    <Button size="sm" variant={selected.status === "scheduled" ? "primary" : "outline"} onClick={() => setItemStatus(selected.id, "scheduled")}>
                      Schedule
                    </Button>
                  </div>
                </div>
                {selectedMeta.reasonText && (
                  <p className="text-sm"><span className="font-medium">Reason:</span> {selectedMeta.reasonText}</p>
                )}
                {selectedMeta.note && (
                  <p className="text-sm text-muted"><span className="font-medium text-ink">GP Note:</span> {selectedMeta.note}</p>
                )}
              </section>

              {/* Reused CH IPS / CH EMR patient-summary display */}
              <PatientBanner patient={selectedSummary.patient} />
              <EmergencyOverview summary={selectedSummary} />
              <div className="space-y-2">
                {summaryKeys.map((k) => (
                  <SectionView key={k} k={k} data={selectedSummary.sections[k] as never} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
