import { Phone } from "lucide-react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { resolveConcept } from "@/fhir/concept";
import type {
  Allergy, CareTeamMember, Condition, Contact, DeviceItem, DocumentItem, Dosage, FlagItem, Immunization,
  Medication, ObservationItem, Procedure, Timing,
} from "@/fhir/model";
import { formatDate, formatPeriod, telHref } from "@/lib/format";
import { Badge } from "./ui/badge";
import { ConceptText } from "./ConceptText";
import { Fact, Facts } from "./Fact";

/** FHIR code values (active, high, …) are shown translated when the viewer knows them, else as sent. */
export const useEnum = () => {
  const { t } = useTranslation();
  return (code: string | undefined) => (code ? t(`enum.${code}`, { defaultValue: code }) : undefined);
};

const Row = ({ children }: { children: React.ReactNode }) => <li className="border-t border-line py-3 first:border-t-0 first:pt-0 last:pb-0">{children}</li>;
export const RowList = ({ children }: { children: React.ReactNode }) => <ul>{children}</ul>;
const Title = ({ children }: { children: React.ReactNode }) => <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 font-medium">{children}</div>;

export function PhoneLink({ phone }: { phone: string }) {
  const href = telHref(phone);
  if (!href) return <span>{phone}</span>;
  return (
    <a href={href} className="inline-flex items-center gap-1 font-medium whitespace-nowrap">
      <Phone aria-hidden="true" className="size-3.5" />
      {phone}
    </a>
  );
}

export function AllergyRow({ a }: { a: Allergy }) {
  const { t, i18n } = useTranslation();
  const en = useEnum();
  const critical = a.criticality === "high";
  const reactions = a.reactions.map((r) => {
    const names = r.manifestations.map((m) => resolveConcept(m, i18n.language).label).filter(Boolean).join(", ");
    return [names || r.description, r.severity ? `(${en(r.severity)})` : ""].filter(Boolean).join(" ");
  }).filter(Boolean);
  return (
    <Row>
      <Title>
        <ConceptText concept={a.concept} />
        {a.criticality && <Badge variant={critical ? "critical" : "outline"}>{t("fields.criticality")}: {en(a.criticality)}</Badge>}
      </Title>
      <Facts>
        <Fact label={t("fields.type")}>{en(a.type)}</Fact>
        <Fact label={t("fields.category")}>{a.categories.map((c) => en(c)).join(", ")}</Fact>
        <Fact label={t("fields.clinicalStatus")}>{a.clinicalStatus && <ConceptText concept={a.clinicalStatus} showCodes={false} />}</Fact>
        <Fact label={t("fields.verification")}>{a.verificationStatus && <ConceptText concept={a.verificationStatus} showCodes={false} />}</Fact>
        <Fact label={t("fields.reaction")}>{reactions.join("; ")}</Fact>
        <Fact label={t("fields.onset")}>{formatDate(a.onset, i18n.language)}</Fact>
        <Fact label={t("fields.recorded")}>{formatDate(a.recordedDate, i18n.language)}</Fact>
      </Facts>
    </Row>
  );
}

export function ConditionRow({ c }: { c: Condition }) {
  const { t, i18n } = useTranslation();
  return (
    <Row>
      <Title><ConceptText concept={c.concept} /></Title>
      <Facts>
        <Fact label={t("fields.clinicalStatus")}>{c.clinicalStatus && <ConceptText concept={c.clinicalStatus} showCodes={false} />}</Fact>
        <Fact label={t("fields.verification")}>{c.verificationStatus && <ConceptText concept={c.verificationStatus} showCodes={false} />}</Fact>
        <Fact label={t("fields.severity")}>{c.severity && <ConceptText concept={c.severity} showCodes={false} />}</Fact>
        <Fact label={t("fields.onset")}>{formatDate(c.onset, i18n.language)}</Fact>
        <Fact label={t("fields.abatement")}>{formatDate(c.abatement, i18n.language)}</Fact>
        <Fact label={t("fields.recorded")}>{formatDate(c.recordedDate, i18n.language)}</Fact>
      </Facts>
    </Row>
  );
}

export function timingText(t: TFunction, language: string, tm: Timing): string | undefined {
  const parts: string[] = [];
  const code = resolveConcept(tm.code, language).label;
  if (code) parts.push(code);
  if (tm.when.length) parts.push(tm.when.map((w) => t(`timing.when.${w}`, { defaultValue: w })).join(", "));
  if (tm.frequency !== undefined && tm.period !== undefined && tm.periodUnit) {
    const unit = t(`timing.unit.${tm.periodUnit}`, { defaultValue: tm.periodUnit });
    parts.push(t("timing.times", { count: tm.frequency, period: tm.period === 1 ? unit : `${tm.period} ${unit}` }));
  }
  return parts.length ? parts.join(" · ") : undefined;
}

function DosageLine({ d }: { d: Dosage }) {
  const { t, i18n } = useTranslation();
  const timing = timingText(t, i18n.language, d.timing);
  const main = [d.dose, timing].filter(Boolean).join(" · ");
  return (
    <li className="text-sm">
      {main && <span className="font-medium">{main}</span>}
      {d.route && <span className="text-muted"> · <ConceptText concept={d.route} showCodes={false} /></span>}
      {d.asNeeded && <Badge variant="outline" className="ml-2">{t("fields.asNeeded")}</Badge>}
      {d.text && <p>{d.text}</p>}
      {d.instructions.map((i) => <p key={i} className="text-muted">{t("fields.instructions")}: {i}</p>)}
    </li>
  );
}

export function MedicationRow({ m }: { m: Medication }) {
  const { t, i18n } = useTranslation();
  const en = useEnum();
  const inactive = m.status !== undefined && !["active", "intended", "unknown"].includes(m.status);
  return (
    <Row>
      <Title>
        <ConceptText concept={m.name} />
        {m.status && <Badge variant={m.status === "active" ? "accent" : "outline"}>{en(m.status)}</Badge>}
      </Title>
      <Facts>
        <Fact label={t("fields.form")}>{m.form && <ConceptText concept={m.form} showCodes={false} />}</Fact>
        <Fact label={t("fields.strength")}>{m.strength}</Fact>
        <Fact label={t("fields.reason")}>{m.reasons.length ? m.reasons.map((r, i) => <span key={i}>{i > 0 && ", "}<ConceptText concept={r} showCodes={false} /></span>) : undefined}</Fact>
        <Fact label={t("fields.period")}>{formatPeriod(m.period, i18n.language)}</Fact>
      </Facts>
      {m.dosages.length > 0 && <ul className={inactive ? "mt-1 opacity-70" : "mt-1"}>{m.dosages.map((d, i) => <DosageLine key={i} d={d} />)}</ul>}
    </Row>
  );
}

export function ImmunizationRow({ i: v }: { i: Immunization }) {
  const { t, i18n } = useTranslation();
  const en = useEnum();
  return (
    <Row>
      <Title><ConceptText concept={v.vaccine} /></Title>
      <Facts>
        <Fact label={t("fields.date")}>{formatDate(v.date, i18n.language)}</Fact>
        <Fact label={t("fields.status")}>{en(v.status)}</Fact>
        <Fact label={t("fields.target")}>{v.targetDiseases.length ? v.targetDiseases.map((d, k) => <span key={k}>{k > 0 && ", "}<ConceptText concept={d} showCodes={false} /></span>) : undefined}</Fact>
        <Fact label={t("fields.doseNumber")}>{v.doseNumber}</Fact>
        <Fact label={t("fields.lot")}>{v.lotNumber}</Fact>
      </Facts>
    </Row>
  );
}

export function ProcedureRow({ p }: { p: Procedure }) {
  const { t, i18n } = useTranslation();
  const en = useEnum();
  return (
    <Row>
      <Title><ConceptText concept={p.concept} /></Title>
      <Facts>
        <Fact label={t("fields.date")}>{formatPeriod(p.date, i18n.language)}</Fact>
        <Fact label={t("fields.status")}>{en(p.status)}</Fact>
      </Facts>
    </Row>
  );
}

export function DeviceRow({ d }: { d: DeviceItem }) {
  const { t, i18n } = useTranslation();
  const en = useEnum();
  return (
    <Row>
      <Title><ConceptText concept={d.concept} /></Title>
      <Facts>
        <Fact label={t("fields.status")}>{en(d.status)}</Fact>
        <Fact label={t("fields.bodySite")}>{d.bodySite && <ConceptText concept={d.bodySite} showCodes={false} />}</Fact>
        <Fact label={t("fields.date")}>{formatDate(d.date, i18n.language)}</Fact>
        <Fact label={t("fields.mri")}>{d.mriSafety && <ConceptText concept={d.mriSafety} showCodes={false} />}</Fact>
        <Fact label={t("fields.udi")}><span className="font-mono text-xs break-all">{d.udi}</span></Fact>
      </Facts>
    </Row>
  );
}

export function ObservationRow({ o }: { o: ObservationItem }) {
  const { t, i18n } = useTranslation();
  return (
    <Row>
      <Title><ConceptText concept={o.concept} /></Title>
      <Facts>
        <Fact label={t("fields.value")}>{o.value ? <ConceptText concept={o.value} /> : o.valueText}</Fact>
        <Fact label={t("fields.date")}>{formatPeriod(o.date, i18n.language)}</Fact>
      </Facts>
    </Row>
  );
}

export function DocumentRow({ d }: { d: DocumentItem }) {
  const { t, i18n } = useTranslation();
  return (
    <Row>
      <Title>{d.description ?? (d.type ? <ConceptText concept={d.type} /> : t("fields.noLabel"))}</Title>
      <Facts>
        <Fact label={t("fields.type")}>{d.description && d.type && <ConceptText concept={d.type} showCodes={false} />}</Fact>
        <Fact label={t("fields.date")}>{formatDate(d.date, i18n.language)}</Fact>
        <Fact label={t("fields.status")}>{d.status}</Fact>
        <Fact label={d.contentType ?? ""}>{d.url && <a href={d.url} target="_blank" rel="noopener noreferrer">{t("fields.openDocument")}</a>}</Fact>
      </Facts>
    </Row>
  );
}

export function ContactRow({ c }: { c: Contact }) {
  const { t } = useTranslation();
  return (
    <Row>
      <Title>
        <span>{c.names[0] ?? t("overview.unnamed")}</span>
        {c.relationships.map((r, i) => <span key={i} className="font-normal text-muted">(<ConceptText concept={r} showCodes={false} />)</span>)}
      </Title>
      <Facts>
        <Fact label={t("patient.phone")}>{c.phones.length ? c.phones.map((p) => <PhoneLink key={p} phone={p} />) : undefined}</Fact>
        <Fact label={t("patient.language")}>{c.preferredLanguage && <ConceptText concept={c.preferredLanguage} showCodes={false} />}</Fact>
      </Facts>
    </Row>
  );
}

export function CareTeamRow({ m }: { m: CareTeamMember }) {
  const { t } = useTranslation();
  return (
    <Row>
      <Title>{m.name || t("overview.unnamed")}</Title>
      <Facts>
        <Fact label={t("fields.role")}>{m.role && <ConceptText concept={m.role} showCodes={false} />}</Fact>
        <Fact label={t("fields.organization")}>{m.organization}</Fact>
        <Fact label={t("patient.phone")}>{m.phones.length ? m.phones.map((p) => <PhoneLink key={p} phone={p} />) : undefined}</Fact>
      </Facts>
    </Row>
  );
}

export function FlagRow({ f }: { f: FlagItem }) {
  const { t, i18n } = useTranslation();
  const en = useEnum();
  return (
    <Row>
      <Title>
        <ConceptText concept={f.concept} />
        {f.status && <Badge variant="outline">{en(f.status)}</Badge>}
      </Title>
      <Facts>
        <Fact label={t("fields.category")}>{f.categories.length ? f.categories.map((c, i) => <span key={i}>{i > 0 && ", "}<ConceptText concept={c} showCodes={false} /></span>) : undefined}</Fact>
        <Fact label={t("fields.period")}>{formatPeriod(f.period, i18n.language)}</Fact>
      </Facts>
    </Row>
  );
}
