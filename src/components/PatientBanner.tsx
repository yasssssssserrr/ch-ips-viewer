import { useTranslation } from "react-i18next";
import type { PatientInfo } from "@/fhir/model";
import { formatDate } from "@/lib/format";
import { ConceptText } from "./ConceptText";
import { PhoneLink, useEnum } from "./ItemRows";

export function PatientBanner({ patient }: { patient: PatientInfo | undefined }) {
  const { t, i18n } = useTranslation();
  const en = useEnum();
  if (!patient) return <section aria-label={t("patient.title")} className="rounded-lg border border-dashed border-line-strong px-4 py-3 text-muted">{t("patient.unnamed")}</section>;
  const item = (label: string, value: React.ReactNode) => (Array.isArray(value) ? value.length > 0 : value) ? <div><dt className="text-xs text-muted">{label}</dt><dd>{value}</dd></div> : null;
  const ids = patient.identifiers.map((i) => i.value);
  return (
    <section aria-labelledby="patient-h" className="rounded-lg border border-line bg-surface px-4 py-4 sm:px-6">
      <h2 id="patient-h" className="text-2xl font-semibold tracking-tight" data-testid="patient-name">{patient.names[0] ?? t("patient.unnamed")}</h2>
      <dl className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-4">
        {item(t("patient.birthDate"), formatDate(patient.birthDate, i18n.language))}
        {item(t("patient.gender"), en(patient.gender))}
        {item(t("patient.identifier"), ids.length ? <span className="font-mono text-sm break-all">{ids.join(", ")}</span> : null)}
        {item(t("patient.address"), patient.addresses[0])}
        {item(t("patient.phone"), patient.telecoms.filter((x) => x.system === "phone").map((x) => <PhoneLink key={x.value} phone={x.value} />))}
        {/* shown only when the data states it */}
        {item(t("patient.language"), patient.preferredLanguage && <ConceptText concept={patient.preferredLanguage} showCodes={false} />)}
      </dl>
    </section>
  );
}
