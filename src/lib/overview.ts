import type { Allergy, Medication } from "@/fhir/model";

const ALLERGY_INACTIVE = ["inactive", "resolved"];

/** Allergies the source marks as high criticality and not as inactive/resolved. Nothing is ranked or inferred. */
export function criticalAllergies(items: Allergy[]): Allergy[] {
  return items.filter((a) => {
    const status = a.clinicalStatus?.codings.find((c) => c.code)?.code;
    return a.criticality === "high" && !(status && ALLERGY_INACTIVE.includes(status));
  });
}

/** Medication entries whose status is explicitly "active". Others stay in the full section. */
export const activeMedications = (items: Medication[]): Medication[] => items.filter((m) => m.status === "active");
