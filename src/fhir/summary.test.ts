import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseBundleText } from "./bundle";
import { resolveConcept, toConcept } from "./concept";
import { summarize, type PatientSummary } from "./summary";

const example = (file: string): PatientSummary => {
  const parsed = parseBundleText(readFileSync(`public/examples/${file}`, "utf8"));
  if (!parsed.ok) throw new Error(`example ${file} must parse: ${parsed.error}`);
  return summarize(parsed.bundle);
};
const codes = (s: PatientSummary) => s.issues.map((i) => i.code);

describe("parseBundleText (structural parse only)", () => {
  it.each([
    ["not json at all", "invalidJson"],
    ["[1,2]", "notAnObject"],
    ["null", "notAnObject"],
    ['{"hello":"world"}', "notABundle"],
    ['{"resourceType":"Patient"}', "notABundle"],
    ['{"resourceType":"Bundle","entry":[]}', "noEntries"],
  ])("rejects %s", (text, error) => {
    expect(parseBundleText(text)).toEqual({ ok: false, error });
  });

  it("accepts the not-FHIR example file as an error, not a crash", () => {
    expect(parseBundleText(readFileSync("public/examples/edge/not-fhir.json", "utf8"))).toEqual({ ok: false, error: "notABundle" });
  });
});

describe("full German emergency record", () => {
  const s = example("hanna-beispiel-de.json");

  it("resolves the patient through Composition.subject", () => {
    expect(s.origin).toBe("composition");
    expect(s.patient?.names).toEqual(["Hanna Beispiel"]);
    expect(s.patient?.identifiers[0]?.value).toBe("756.0000.0000.01");
  });

  it("keeps every section's entries and statuses", () => {
    expect(s.sections.emergencyContacts.items.map((c) => c.phones[0])).toEqual(["+41 79 555 01 01", "+41 78 555 02 02"]);
    expect(s.sections.allergies.items).toHaveLength(2);
    expect(s.sections.allergies.items[0]?.criticality).toBe("high");
    expect(s.sections.problems.items).toHaveLength(3);
    expect(s.sections.pastProblems.items).toHaveLength(1);
    expect(s.sections.devices.items[0]?.concept.codings[0]?.code).toBe("14106009");
    expect(s.sections.devices.items[0]?.mriSafety?.codings[0]?.code).toBe("mr-conditional");
    expect(s.sections.cognitiveDisability.status).toBe("none-known");
    expect(s.sections.pregnancy.status).toBe("not-asked");
  });

  it("resolves Medication resources and formats dosage parts", () => {
    const meds = s.sections.medications.items;
    expect(meds).toHaveLength(4);
    expect(meds[0]?.name.text).toBe("Metformin 1000 mg");
    expect(meds[0]?.strength).toBe("1000 mg / 1 Tablette");
    expect(meds[0]?.dosages.map((d) => d.timing.when)).toEqual([["MORN"], ["EVE"]]);
    expect(meds[1]?.dosages[0]?.instructions).toEqual(["INR-Pass mitführen"]);
    expect(meds[3]?.status).toBe("stopped");
  });

  it("drops non-http attachment URLs", () => {
    expect(s.sections.otherDocuments.items[0]?.url).toBeUndefined();
    expect(s.sections.advanceDirectives.items[0]?.url).toBe("https://example.org/documents/patientenverfuegung.pdf");
  });

  it("does not report problems for a clean bundle", () => {
    expect(s.issues.filter((i) => i.level !== "info")).toEqual([]);
  });
});

describe("absent data is not a negative finding (core requirement)", () => {
  const s = example("claire-exemple-fr.json");

  it("emptyReason nilknown is an explicit 'none known'", () => {
    expect(s.sections.allergies.status).toBe("none-known");
    expect(s.sections.devices.status).toBe("none-known");
  });

  it("a coded 'no known problems' entry is an explicit 'none known'", () => {
    expect(s.sections.problems.status).toBe("none-known");
    expect(s.sections.problems.items[0]?.absence?.kind).toBe("none-known");
  });

  it("emptyReason unavailable means unknown, never 'no medication'", () => {
    expect(s.sections.medications.status).toBe("unavailable");
    expect(s.sections.medications.items).toEqual([]);
  });

  it("keeps not-asked and withheld apart", () => {
    expect(s.sections.resuscitation.status).toBe("not-asked");
    expect(s.sections.riskFactors.status).toBe("withheld");
  });

  it("an empty section without a reason is neither none-known nor unknown", () => {
    expect(s.sections.procedures.status).toBe("empty-no-reason");
  });

  it("a data-absent-reason concept is 'unknown', not a finding", () => {
    expect(s.sections.pastProblems.status).toBe("unavailable");
  });

  it("sections missing from the document are not-documented", () => {
    for (const key of ["immunizations", "advanceDirectives", "pregnancy", "cognitiveDisability", "physicalDisability"] as const) {
      expect(s.sections[key].status).toBe("not-documented");
    }
  });

  it("flags a section that mixes real entries with a 'none known' statement", () => {
    const bundle = {
      resourceType: "Bundle",
      entry: [
        { fullUrl: "urn:uuid:c", resource: { resourceType: "Composition", section: [{ code: { coding: [{ system: "http://loinc.org", code: "48765-2" }] }, entry: [{ reference: "urn:uuid:a" }, { reference: "urn:uuid:n" }] }] } },
        { fullUrl: "urn:uuid:a", resource: { resourceType: "AllergyIntolerance", code: { text: "Latex" } } },
        { fullUrl: "urn:uuid:n", resource: { resourceType: "AllergyIntolerance", code: { coding: [{ system: "http://snomed.info/sct", code: "716186003" }] } } },
      ],
    };
    const r = summarize(bundle);
    expect(r.sections.allergies.status).toBe("entries");
    expect(r.sections.allergies.items).toHaveLength(1);
    expect(codes(r)).toContain("contradictoryAbsence");
  });
});

describe("reference resolution", () => {
  const s = example("marco-esempio-it.json");

  it("resolves relative references against absolute fullUrls, with the Composition last", () => {
    expect(s.patient?.names).toEqual(["Marco Esempio"]);
    expect(s.sections.allergies.items[0]?.concept.text).toBe("Veleno di api");
    expect(s.sections.medications.items[0]?.resourceType).toBe("MedicationRequest");
    expect(s.sections.medications.items[0]?.dosages[0]?.asNeeded).toBe(true);
  });

  it("reports unknown references and keeps the resolvable entries", () => {
    expect(s.sections.problems.items).toHaveLength(1);
    expect(s.issues.filter((i) => i.code === "unresolvedReference").length).toBe(3);
  });

  it("a section whose entries all dangle is 'unresolved', not empty", () => {
    expect(s.sections.immunizations.status).toBe("unresolved");
  });

  it("resolves #contained references", () => {
    const r = summarize({
      resourceType: "Bundle",
      entry: [
        { fullUrl: "urn:uuid:c", resource: { resourceType: "Composition", section: [{ code: { coding: [{ system: "http://loinc.org", code: "10160-0" }] }, entry: [{ reference: "urn:uuid:m" }] }] } },
        { fullUrl: "urn:uuid:m", resource: { resourceType: "MedicationStatement", status: "active", contained: [{ resourceType: "Medication", id: "x", code: { text: "Contained drug" } }], medicationReference: { reference: "#x" } } },
      ],
    });
    expect(r.sections.medications.items[0]?.name.text).toBe("Contained drug");
  });
});

describe("bundle without Composition", () => {
  const s = example("sam-example-en-no-composition.json");

  it("groups resources by type, whatever the order", () => {
    expect(s.origin).toBe("resources");
    expect(s.patient?.names).toEqual(["Sam Example"]);
    expect(s.sections.problems.items).toHaveLength(1);
    expect(s.sections.allergies.items[0]?.criticality).toBe("high");
  });

  it("types that are absent are 'not documented', never 'none'", () => {
    expect(s.sections.medications.status).toBe("not-documented");
    expect(s.sections.devices.status).toBe("not-documented");
  });

  it("is transparent about resources it does not render", () => {
    expect(s.unrenderedTypes).toEqual({ Observation: 1 });
  });

  it("survives a bundle without a patient and with junk entries", () => {
    const r = summarize(JSON.parse(readFileSync("public/examples/edge/bundle-without-patient.json", "utf8")));
    expect(r.patient).toBeUndefined();
    expect(codes(r)).toEqual(expect.arrayContaining(["entrySkipped", "noPatient"]));
    expect(r.sections.problems.items).toHaveLength(1);
  });
});

describe("never throws on hostile input", () => {
  it.each([
    [{ resourceType: "Bundle", entry: [{ resource: { resourceType: "Composition", section: "nope", subject: 5 } }] }],
    [{ resourceType: "Bundle", entry: [{ resource: { resourceType: "Composition", section: [null, 3, { code: 7, entry: [null, "x", { reference: 9 }] }] } }] }],
    [{ resourceType: "Bundle", entry: [{ resource: { resourceType: "Patient", name: [null, { given: 4, family: {} }], address: "x" } }] }],
    [{ resourceType: "Bundle", entry: [{ resource: { resourceType: "MedicationStatement", medicationReference: { reference: [] }, dosage: [null, { timing: 5, doseAndRate: "x" }] } }] }],
    [{ resourceType: "Bundle", entry: [{ resource: { resourceType: "AllergyIntolerance", reaction: [{ manifestation: [null, 1] }], code: [] } }] }],
  ])("%j", (bundle) => {
    expect(() => summarize(bundle as never)).not.toThrow();
  });
});

describe("declared profiles are reported, not validated", () => {
  it("lists meta.profile of the Composition", () => {
    const r = summarize({ resourceType: "Bundle", entry: [{ resource: { resourceType: "Composition", meta: { profile: ["http://fhir.ch/ig/ch-emr/StructureDefinition/ch-emr-composition"] }, title: "T" } }] });
    expect(r.composition?.declaredProfiles).toEqual(["http://fhir.ch/ig/ch-emr/StructureDefinition/ch-emr-composition"]);
  });
});

describe("resolveConcept (localisation, never machine translation)", () => {
  const allergy = toConcept({
    text: "Penicillin-Allergie",
    coding: [{ system: "http://snomed.info/sct", code: "91936005", display: "Allergy to penicillin" }],
    _text: { extension: [{ url: "http://hl7.org/fhir/StructureDefinition/translation", extension: [{ url: "lang", valueCode: "fr" }, { url: "content", valueString: "Allergie à la pénicilline" }] }] },
  });

  it("uses the translation in the selected language", () => {
    expect(resolveConcept(allergy, "fr")).toMatchObject({ label: "Allergie à la pénicilline", localised: true });
  });

  it("matches on the primary language subtag", () => {
    const c = toConcept({ coding: [{ code: "x", display: "orig", designation: [{ language: "de-CH", value: "Grüezi" }] }] });
    expect(resolveConcept(c, "de").label).toBe("Grüezi");
  });

  it("falls back to the original text, unchanged, when the language is missing", () => {
    expect(resolveConcept(allergy, "it")).toMatchObject({ label: "Penicillin-Allergie", localised: false });
  });

  it("falls back to coding.display when there is no text", () => {
    const c = toConcept({ coding: [{ system: "http://snomed.info/sct", code: "1", display: "Only display" }] });
    expect(resolveConcept(c, "de").label).toBe("Only display");
  });

  it("always keeps the original code and system", () => {
    expect(resolveConcept(allergy, "fr").codes).toEqual([{ system: "SNOMED CT", code: "91936005" }]);
  });

  it("copes with a concept that has no label at all", () => {
    const r = resolveConcept(toConcept({ coding: [{ system: "http://loinc.org", code: "42" }] }), "en");
    expect(r.label).toBeUndefined();
    expect(r.codes).toEqual([{ system: "LOINC", code: "42" }]);
  });
});
