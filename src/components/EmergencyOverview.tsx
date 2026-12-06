import { Activity, HeartPulse, Phone, Pill, ShieldAlert, Siren, Stethoscope, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { PatientSummary, SectionData } from "@/fhir/summary";
import { formatDate } from "@/lib/format";
import { activeMedications, criticalAllergies } from "@/lib/overview";
import { cn } from "@/lib/utils";
import { Badge } from "./ui/badge";
import { ConceptText } from "./ConceptText";
import { PhoneLink, timingText, useEnum } from "./ItemRows";
import { StatusNote } from "./StatusNote";

const PREVIEW = 5;

function Block({ icon: Icon, title, children, className }: { icon: LucideIcon; title: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 border-t border-line pt-3", className)}>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><Icon aria-hidden="true" className="size-4 text-muted" />{title}</h3>
      {children}
    </div>
  );
}

const More = ({ n }: { n: number }) => {
  const { t } = useTranslation();
  return n > 0 ? <p className="mt-1 text-sm text-muted">{t("overview.more", { count: n })}</p> : null;
};

/** Shows `entries` when there are any, otherwise the exact status of the section. */
function WhenEntries<T>({ data, children }: { data: SectionData<T>; children: ReactNode }) {
  return data.status === "entries" ? <>{children}</> : <StatusNote data={data} compact />;
}

export function EmergencyOverview({ summary }: { summary: PatientSummary }) {
  const { t, i18n } = useTranslation();
  const en = useEnum();
  const s = summary.sections;
  const critical = criticalAllergies(s.allergies.items);
  const meds = activeMedications(s.medications.items);
  const risks = [...s.riskFactors.items, ...s.alerts.items];
  const riskStatus = s.riskFactors.status === "entries" || s.alerts.status === "entries" ? "entries" : s.riskFactors.status === "not-documented" ? s.alerts.status : s.riskFactors.status;
  return (
    <section aria-labelledby="overview-h" className="rounded-lg border border-line-strong bg-surface" data-testid="emergency-overview">
      <header className="border-b border-line px-4 py-3 sm:px-6">
        <h2 id="overview-h" className="flex items-center gap-2 text-xl font-semibold"><Siren aria-hidden="true" className="size-5 text-accent" />{t("overview.title")}</h2>
        <p className="text-sm text-muted">{t("overview.lead")}</p>
      </header>
      <div className="grid gap-x-8 gap-y-4 px-4 py-4 sm:px-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Block icon={TriangleAlert} title={t("overview.allergies")} className="border-t-0 pt-0">
            <WhenEntries data={s.allergies}>
              {critical.length > 0 ? (
                <ul className="rounded-md border border-critical bg-critical-soft px-3 py-2" data-testid="critical-allergies">
                  {critical.map((a, i) => (
                    <li key={i} className="py-1 font-medium text-critical">
                      <ConceptText concept={a.concept} />
                      {a.reactions[0] && <span className="block text-sm font-normal text-ink">{a.reactions[0].manifestations.length > 0 ? <ConceptText concept={a.reactions[0].manifestations[0]} showCodes={false} /> : a.reactions[0].description}{a.reactions[0].severity ? ` (${en(a.reactions[0].severity)})` : ""}</span>}
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm">{t("overview.noneCritical", { count: s.allergies.items.length })}</p>}
            </WhenEntries>
          </Block>
          <Block icon={Pill} title={t("overview.medications")}>
            <WhenEntries data={s.medications}>
              {meds.length > 0 ? (
                <ul className="space-y-1.5">
                  {meds.slice(0, PREVIEW).map((m, i) => {
                    const d = m.dosages[0];
                    const dose = d ? [d.dose, timingText(t, i18n.language, d.timing)].filter(Boolean).join(" · ") : "";
                    return <li key={i}><ConceptText concept={m.name} showCodes={false} className="font-medium" />{dose && <span className="text-muted"> — {dose}</span>}</li>;
                  })}
                </ul>
              ) : <p className="text-sm">{t("overview.noneActive", { count: s.medications.items.length })}</p>}
              <More n={Math.max(0, meds.length - PREVIEW)} />
              {s.medications.items.length > meds.length && meds.length > 0 && <p className="mt-1 text-sm text-muted">{t("overview.moreMeds", { count: s.medications.items.length - meds.length })}</p>}
            </WhenEntries>
          </Block>
          <Block icon={Stethoscope} title={t("overview.problems")}>
            <WhenEntries data={s.problems}>
              <ul className="space-y-1">{s.problems.items.slice(0, PREVIEW).map((c, i) => <li key={i}><ConceptText concept={c.concept} showCodes={false} />{c.onset && <span className="text-muted"> · {formatDate(c.onset, i18n.language)}</span>}</li>)}</ul>
              <More n={Math.max(0, s.problems.items.length - PREVIEW)} />
            </WhenEntries>
          </Block>
        </div>
        <div className="space-y-4">
          <Block icon={Phone} title={t("overview.contacts")} className="lg:border-t-0 lg:pt-0">
            <WhenEntries data={s.emergencyContacts}>
              <ul className="space-y-2">
                {s.emergencyContacts.items.map((c, i) => (
                  <li key={i}>
                    <span className="font-medium">{c.names[0] ?? t("overview.unnamed")}</span>
                    {c.relationships[0] && <span className="text-muted"> (<ConceptText concept={c.relationships[0]} showCodes={false} />)</span>}
                    <div className="mt-1 flex flex-wrap gap-2">
                      {c.phones.map((p) => <PhoneButton key={p} phone={p} name={c.names[0] ?? t("overview.unnamed")} />)}
                    </div>
                  </li>
                ))}
              </ul>
            </WhenEntries>
          </Block>
          <Block icon={HeartPulse} title={t("overview.resuscitation")}>
            <WhenEntries data={s.resuscitation}>
              <ul className="space-y-1">{s.resuscitation.items.map((o, i) => (
                <li key={i}>{o.value ? <ConceptText concept={o.value} className="font-medium" /> : o.valueText}{o.date && <span className="block text-sm text-muted">{formatDate(o.date, i18n.language)}</span>}</li>
              ))}</ul>
            </WhenEntries>
          </Block>
          <Block icon={ShieldAlert} title={t("overview.risks")}>
            <WhenEntries data={{ ...s.riskFactors, status: riskStatus, items: risks }}>
              <ul className="space-y-1">{risks.map((f, i) => <li key={i}><ConceptText concept={f.concept} showCodes={false} />{f.status && f.status !== "active" && <Badge variant="outline" className="ml-2">{en(f.status)}</Badge>}</li>)}</ul>
            </WhenEntries>
          </Block>
          <Block icon={Activity} title={t("overview.implants")}>
            <WhenEntries data={s.devices}>
              <ul className="space-y-1">{s.devices.items.map((d, i) => <li key={i}><ConceptText concept={d.concept} showCodes={false} />{d.mriSafety && <span className="text-muted"> · {t("fields.mri")}: <ConceptText concept={d.mriSafety} showCodes={false} /></span>}</li>)}</ul>
            </WhenEntries>
          </Block>
        </div>
      </div>
    </section>
  );
}

function PhoneButton({ phone, name }: { phone: string; name: string }) {
  const { t } = useTranslation();
  return (
    <span className="inline-flex min-h-10 items-center rounded-md border border-line-strong bg-paper px-3" title={t("overview.call", { name })}>
      <PhoneLink phone={phone} />
    </span>
  );
}
