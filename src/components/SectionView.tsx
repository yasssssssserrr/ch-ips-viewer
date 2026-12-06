import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import type { Absence } from "@/fhir/model";
import type { SectionData, SectionKey, SectionItems } from "@/fhir/summary";
import {
  AllergyRow, CareTeamRow, ConditionRow, ContactRow, DeviceRow, DocumentRow, FlagRow, ImmunizationRow,
  MedicationRow, ObservationRow, ProcedureRow, RowList,
} from "./ItemRows";
import { ConceptText } from "./ConceptText";
import { StatusNote } from "./StatusNote";

function Rows({ k, items }: { k: SectionKey; items: unknown[] }) {
  const list = items;
  const each = (render: (item: never) => React.ReactNode) => <RowList>{list.map((it, i) => <Fragment key={i}>{render(it as never)}</Fragment>)}</RowList>;
  switch (k) {
    case "emergencyContacts": return each((c: SectionItems["emergencyContacts"]) => <ContactRow c={c} />);
    case "careTeam": return each((m: SectionItems["careTeam"]) => <CareTeamRow m={m} />);
    case "medications": return each((m: SectionItems["medications"]) => <MedicationRow m={m} />);
    case "immunizations": return each((i: SectionItems["immunizations"]) => <ImmunizationRow i={i} />);
    case "allergies": return each((a: SectionItems["allergies"]) => <AllergyRow a={a} />);
    case "riskFactors":
    case "alerts": return each((f: SectionItems["alerts"]) => <FlagRow f={f} />);
    case "problems":
    case "pastProblems": return each((c: SectionItems["problems"]) => <ConditionRow c={c} />);
    case "procedures": return each((p: SectionItems["procedures"]) => <ProcedureRow p={p} />);
    case "advanceDirectives":
    case "otherDocuments": return each((d: SectionItems["otherDocuments"]) => <DocumentRow d={d} />);
    case "devices": return each((d: SectionItems["devices"]) => <DeviceRow d={d} />);
    default: return each((o: SectionItems["resuscitation"]) => <ObservationRow o={o} />);
  }
}

/** A section with its heading, the entries, or the exact reason there are none. */
export function SectionView({ k, data, headingId }: { k: SectionKey; data: SectionData<SectionItems[SectionKey]>; headingId?: string }) {
  const { t } = useTranslation();
  const absence = (data.items as { absence?: Absence }[]).find((i) => i.absence)?.absence?.concept;
  return (
    <section id={headingId ?? `section-${k}`} aria-labelledby={`h-${k}`} className="scroll-mt-28 border-t border-line-strong pt-4 pb-6" data-section={k} data-status={data.status}>
      <h2 id={`h-${k}`} className="mb-3 flex flex-wrap items-baseline gap-x-3 text-lg font-semibold">
        {t(`sections.${k}`)}
        {data.status === "entries" && <span className="text-sm font-normal text-muted">{t("sections.entriesCount", { count: data.items.length })}</span>}
      </h2>
      {data.status === "entries" ? <Rows k={k} items={data.items} /> : (
        <div className="space-y-2">
          <StatusNote data={data} />
          {absence && <p className="flex items-baseline gap-2 text-sm text-muted">{t("common.original")}: <ConceptText concept={absence} /></p>}
        </div>
      )}
    </section>
  );
}
