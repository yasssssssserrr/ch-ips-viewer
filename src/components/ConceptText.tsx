import { useTranslation } from "react-i18next";
import type { Concept } from "@/fhir/model";
import { resolveConcept } from "@/fhir/concept";
import { cn } from "@/lib/utils";

/** Localised label plus the original codes. The label is never machine-translated. */
export function ConceptText({ concept, className, showCodes = true }: { concept: Concept | undefined; className?: string; showCodes?: boolean }) {
  const { t, i18n } = useTranslation();
  const r = resolveConcept(concept, i18n.language);
  return (
    <span className={cn("inline-block", className)}>
      <span>{r.label ?? <span className="text-muted italic">{t("fields.noLabel")}</span>}</span>
      {showCodes && r.codes.length > 0 && (
        <span className="mt-0.5 block font-mono text-xs break-all text-muted">
          {r.codes.map((c) => `${c.system} ${c.code}`).join(" · ")}
        </span>
      )}
    </span>
  );
}

/** Plain string for places that cannot hold markup (aria labels, titles). */
export function useConceptLabel(concept: Concept | undefined): string | undefined {
  const { i18n } = useTranslation();
  return resolveConcept(concept, i18n.language).label;
}
