import { describe, expect, it } from "vitest";
import type { Allergy, Medication } from "@/fhir/model";
import { activeMedications, criticalAllergies } from "./overview";

const allergy = (criticality: string | undefined, status?: string): Allergy => ({
  concept: { codings: [], designations: [] },
  categories: [],
  reactions: [],
  criticality,
  clinicalStatus: status ? { codings: [{ code: status }], designations: [] } : undefined,
});
const med = (status?: string): Medication => ({ resourceType: "MedicationStatement", name: { codings: [], designations: [] }, dosages: [], reasons: [], status });

describe("emergency overview selection", () => {
  it("lists only high-criticality, non-inactive allergies", () => {
    const items = [allergy("high"), allergy("low"), allergy(undefined), allergy("high", "resolved"), allergy("high", "active")];
    expect(criticalAllergies(items)).toHaveLength(2);
  });
  it("lists only explicitly active medication", () => {
    expect(activeMedications([med("active"), med("stopped"), med(undefined), med("unknown")])).toHaveLength(1);
  });
});
