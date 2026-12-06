import { useTranslation } from "react-i18next";

const SOURCES = [
  { name: "CH EMR (R4) 1.0.0-ballot", note: "Elektronischer Notfallpass", href: "https://fhir.ch/ig/ch-emr/" },
  { name: "CH IPS (R4) 2.0.0", note: "Swiss International Patient Summary", href: "https://fhir.ch/ig/ch-ips/" },
  { name: "CH Core (R4) 7.0.0-ballot", note: "Swiss base profiles", href: "https://fhir.ch/ig/ch-core/" },
  { name: "HL7 International Patient Summary (IPS) 2.0.0", note: "hl7.fhir.uv.ips", href: "https://hl7.org/fhir/uv/ips/" },
  { name: "SMART App Launch", note: "PKCE, standalone and EHR launch", href: "https://hl7.org/fhir/smart-app-launch/" },
];

export function AboutPage() {
  const { t } = useTranslation();
  return (
    <article className="max-w-prose space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">{t("about.title")}</h1>
      <p>{t("about.what")}</p>
      <p className="rounded-md asserted px-3 py-2 font-medium">{t("about.never")}</p>
      <p>{t("about.scope")}</p>
      <p>{t("about.synthetic")}</p>
      <p>{t("about.translation")}</p>
      <p>{t("about.emblem")}</p>
      <h2 className="pt-2 text-lg font-semibold">{t("about.sources")}</h2>
      <ul className="space-y-1">
        {SOURCES.map((s) => <li key={s.href}><a href={s.href} target="_blank" rel="noopener noreferrer">{s.name}</a> <span className="text-muted">· {s.note}</span></li>)}
      </ul>
    </article>
  );
}
