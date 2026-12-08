import { beforeEach, describe, expect, it } from "vitest";
import type { Json } from "@/fhir/read";
import { summarize } from "@/fhir/summary";
import {
  buildEtocReferralBundle,
  extractReferralMeta,
  FAILING_DEMO_FORM,
  loadReferralQueue,
  VALID_DEMO_FORM,
} from "./referral";

const URN_UUID = /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

beforeEach(() => {
  localStorage.clear();
});

describe("CH eTOC referral builder", () => {
  it("omits ServiceRequest.identifier on the failing demo form", () => {
    const bundle = buildEtocReferralBundle(FAILING_DEMO_FORM);
    const entries = bundle.entry as { resource: Json }[];
    const sr = entries.find((e) => e.resource.resourceType === "ServiceRequest")?.resource;
    expect(sr?.identifier).toBeUndefined();
  });

  it("uses valid lowercase RFC 4122 urn:uuid values for bundle identifier and all fullUrls", () => {
    const bundle = buildEtocReferralBundle(VALID_DEMO_FORM);
    const idValue = (bundle.identifier as Json).value as string;
    expect(idValue).toMatch(URN_UUID);
    const entries = bundle.entry as { fullUrl: string }[];
    expect(entries.length).toBeGreaterThan(5);
    for (const e of entries) {
      expect(e.fullUrl).toMatch(URN_UUID);
    }
  });

  it("builds a valid CH eTOC Bundle that the patient-summary display can summarize", () => {
    const bundle = buildEtocReferralBundle(VALID_DEMO_FORM);
    const meta = extractReferralMeta(bundle);
    expect(meta.serviceRequestText).toBe("Cardiology evaluation for exertional chest pain");
    expect(meta.patientName).toBe("Susanna Ufferer");
    expect(meta.gpLabel).toBe("Dr. med. Anna Keller · Hausarztpraxis Limmat");
    expect(meta.specialistLabel).toBe("Dr. med. Lukas Meier · Kantonsspital Kardiologie");

    const summary = summarize(bundle);
    expect(summary.patient?.names[0]).toContain("Susanna");
    expect(summary.sections.problems.status).toBe("entries");
    expect(summary.sections.allergies.status).toBe("entries");
    expect(summary.sections.medications.status).toBe("entries");
  });

  it("resolves GP and specialist via FHIR references even when entries are reordered or extra practitioners exist", () => {
    const bundle = buildEtocReferralBundle(VALID_DEMO_FORM);
    const entries = [...(bundle.entry as { fullUrl: string; resource: Json }[])];
    entries.unshift({
      fullUrl: "urn:uuid:00000000-0000-4000-8000-000000000099",
      resource: { resourceType: "Practitioner", name: [{ family: "Dataenterer", given: ["Extra"] }] },
    });
    const meta = extractReferralMeta({ ...bundle, entry: entries.reverse() });
    expect(meta.gpLabel).toBe("Dr. med. Anna Keller · Hausarztpraxis Limmat");
    expect(meta.specialistLabel).toBe("Dr. med. Lukas Meier · Kantonsspital Kardiologie");
  });

  it("does not invent fake birth dates or given names when left blank", () => {
    const bundle = buildEtocReferralBundle({
      ...VALID_DEMO_FORM,
      patientBirthDate: "",
      gpName: "Dr. med. Keller",
    });
    const entries = bundle.entry as { resource: Json }[];
    const pat = entries.find((e) => e.resource.resourceType === "Patient")?.resource;
    expect(pat?.birthDate).toBeUndefined();
    const gp = entries
      .filter((e) => e.resource.resourceType === "Practitioner")
      .map((e) => e.resource)
      .find((p) => ((p.name as Json[])?.[0]?.family as string) === "Keller");
    expect((gp?.name as Json[])?.[0]?.given).toBeUndefined();
  });

  it("ignores malformed localStorage entries instead of crashing", () => {
    localStorage.setItem("ch-ips-viewer.etoc-queue", JSON.stringify([{ broken: true }, null, { id: "x", bundle: "nope" }]));
    const queue = loadReferralQueue();
    expect(queue.length).toBeGreaterThan(0);
    expect(() => extractReferralMeta(queue[0]!.bundle)).not.toThrow();
  });
});
