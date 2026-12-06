import { useTranslation } from "react-i18next";
import { SECTION_KEYS, type PatientSummary, type SectionKey } from "@/fhir/summary";
import { cn } from "@/lib/utils";
import { EmergencyOverview } from "./EmergencyOverview";
import { ParseNotice } from "./ParseNotice";
import { PatientBanner } from "./PatientBanner";
import { SectionView } from "./SectionView";

// The detailed sections in reading order. Required sections of the emergency record come first.
const ORDER: SectionKey[] = ["allergies", "problems", "medications", "emergencyContacts", "careTeam", "resuscitation", "riskFactors", "alerts", "devices", "immunizations", "pastProblems", "procedures", "advanceDirectives", "otherDocuments", "pregnancy", "cognitiveDisability", "physicalDisability", "functionalStatus"];
// Sections that are only worth a place when the data has them: the spec asks to hide these otherwise.
const OPTIONAL = new Set<SectionKey>(["immunizations", "pastProblems", "procedures", "devices", "advanceDirectives", "otherDocuments", "functionalStatus", "alerts", "riskFactors", "pregnancy", "cognitiveDisability", "physicalDisability", "careTeam", "resuscitation"]);

export function visibleSections(summary: PatientSummary): SectionKey[] {
  return ORDER.filter((k) => !OPTIONAL.has(k) || summary.sections[k].status !== "not-documented");
}

export function SummaryView({ summary }: { summary: PatientSummary }) {
  const { t } = useTranslation();
  const keys = visibleSections(summary);
  const unrendered = Object.entries(summary.unrenderedTypes);
  return (
    <div className="space-y-4">
      <PatientBanner patient={summary.patient} />
      <EmergencyOverview summary={summary} />
      <ParseNotice summary={summary} />
      <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8">
        <nav aria-label={t("nav.sections")} className="sticky top-14 z-10 -mx-4 mb-3 overflow-x-auto border-b border-line bg-paper/95 px-4 py-2 backdrop-blur lg:top-20 lg:mx-0 lg:mb-0 lg:self-start lg:overflow-visible lg:border-b-0 lg:bg-transparent lg:px-0">
          <ul className="flex gap-1 whitespace-nowrap lg:flex-col lg:whitespace-normal">
            {keys.map((k) => (
              <li key={k}>
                <a href={`#section-${k}`} className={cn("flex items-center gap-2 rounded px-2 py-1 text-sm no-underline hover:bg-quiet", summary.sections[k].status !== "entries" && "text-muted")} onClick={(e) => { e.preventDefault(); document.getElementById(`section-${k}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
                  <span className={cn("size-1.5 shrink-0 rounded-full", summary.sections[k].status === "entries" ? "bg-accent" : "border border-line-strong")} aria-hidden="true" />
                  {t(`sections.${k}`)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          {keys.map((k) => <SectionView key={k} k={k} data={summary.sections[k] as never} />)}
          {(summary.otherSections.length > 0 || unrendered.length > 0) && (
            <section className="border-t border-line-strong pt-4 pb-6" aria-labelledby="h-other">
              <h2 id="h-other" className="mb-2 text-lg font-semibold">{t("sections.other")}</h2>
              <p className="mb-2 text-sm text-muted">{summary.otherSections.length > 0 ? t("sections.otherLead") : t("sections.unrendered")}</p>
              <ul className="text-sm">
                {summary.otherSections.map((s, i) => <li key={i}>{s.title ?? "—"} <span className="font-mono text-xs text-muted">{s.code}</span> · {t("sections.entriesCount", { count: s.count })}</li>)}
                {unrendered.map(([type, n]) => <li key={type}><span className="font-mono text-xs">{type}</span> × {n}</li>)}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export { SECTION_KEYS };
