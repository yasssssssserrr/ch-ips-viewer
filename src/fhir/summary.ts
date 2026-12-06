import { BundleIndex, type IndexedResource } from "./bundle";
import { conceptHasCode, toConcept } from "./concept";
import type {
  Allergy, CareTeamMember, Concept, Condition, Contact, DeviceItem, DocumentItem, FlagItem, Immunization,
  Medication, ObservationItem, ParseIssue, PatientInfo, Procedure,
} from "./model";
import {
  normalizeAllergy, normalizeCareTeam, normalizeCondition, normalizeContact, normalizeDevice, normalizeDocument,
  normalizeFlag, normalizeImmunization, normalizeMedication, normalizeObservation, normalizePatient,
  normalizeProcedure,
} from "./normalize";
import { arr, obj, objs, str, strs, type Json } from "./read";

export interface SectionItems {
  emergencyContacts: Contact;
  careTeam: CareTeamMember;
  resuscitation: ObservationItem;
  medications: Medication;
  immunizations: Immunization;
  allergies: Allergy;
  riskFactors: FlagItem;
  alerts: FlagItem;
  problems: Condition;
  pastProblems: Condition;
  procedures: Procedure;
  advanceDirectives: DocumentItem;
  otherDocuments: DocumentItem;
  devices: DeviceItem;
  pregnancy: ObservationItem;
  cognitiveDisability: ObservationItem;
  physicalDisability: ObservationItem;
  functionalStatus: ObservationItem;
}
export type SectionKey = keyof SectionItems;

/**
 * Section codes (LOINC) taken from the Composition definitions of the CH EMR 1.0.0-ballot package
 * and the IPS 2.0.0 package. See docs/IMPLEMENTATION-GUIDES.md.
 */
export const SECTION_LOINC: Record<SectionKey, string> = {
  emergencyContacts: "56864-2",
  careTeam: "85847-2",
  resuscitation: "100822-6",
  medications: "10160-0",
  immunizations: "11369-6",
  allergies: "48765-2",
  riskFactors: "46467-7",
  alerts: "104605-1",
  problems: "11450-4",
  pastProblems: "11348-0",
  procedures: "47519-4",
  advanceDirectives: "42348-3",
  otherDocuments: "55108-5",
  devices: "46264-8",
  pregnancy: "10162-6",
  cognitiveDisability: "66610-7",
  physicalDisability: "96386-8",
  functionalStatus: "47420-5",
};
export const SECTION_KEYS = Object.keys(SECTION_LOINC) as SectionKey[];

/**
 * - entries: the source lists items
 * - none-known: the source asserts there are none (emptyReason nilknown, or a "no known …" entry)
 * - unavailable / not-asked / withheld / other-reason: the section is present but empty, with that reason
 * - empty-no-reason: present, empty, no reason given. This is NOT a negative finding.
 * - unresolved: entries are referenced but none could be found in the bundle
 * - load-failed: the server search for this resource type failed (e.g. missing scope), so nothing can be said
 * - not-documented: the source does not contain the section at all. NOT a negative finding.
 */
export type SectionStatus =
  | "entries" | "none-known" | "unavailable" | "not-asked" | "withheld" | "other-reason"
  | "empty-no-reason" | "unresolved" | "load-failed" | "not-documented";

export interface SectionData<T> {
  status: SectionStatus;
  items: T[];
  /** Original emptyReason code, when given. */
  emptyReason?: string;
  /** Section title as written by the author, kept for display next to our own label. */
  title?: string;
}

export type Sections = { [K in SectionKey]: SectionData<SectionItems[K]> };

export interface OtherSection { title?: string; code?: string; count: number }

export interface CompositionInfo {
  title?: string;
  date?: string;
  status?: string;
  type?: Concept;
  language?: string;
  authors: string[];
  declaredProfiles: string[];
}

export interface PatientSummary {
  origin: "composition" | "resources";
  patient?: PatientInfo;
  composition?: CompositionInfo;
  sections: Sections;
  otherSections: OtherSection[];
  /** Resource types present but not rendered (resource mode), with counts. */
  unrenderedTypes: Record<string, number>;
  issues: ParseIssue[];
}

const emptySections = (): Sections =>
  Object.fromEntries(SECTION_KEYS.map((k) => [k, { status: "not-documented", items: [] }])) as unknown as Sections;

const KEY_BY_LOINC = new Map(SECTION_KEYS.map((k) => [SECTION_LOINC[k], k]));
const LOINC = "http://loinc.org";
const RESUSCITATION_SNOMED = "304251008";

type AnyItem = SectionItems[SectionKey];
type Issues = ParseIssue[];

function normalizeFor(key: SectionKey, item: IndexedResource, idx: BundleIndex, issues: Issues): AnyItem[] {
  const r = item.resource;
  const type = String(r.resourceType);
  const wrap = <T,>(fn: () => T): T[] => {
    try {
      return [fn()];
    } catch {
      issues.push({ level: "warning", code: "resourceSkipped", params: { type, id: str(r.id) ?? "?" } });
      return [];
    }
  };
  switch (key) {
    case "emergencyContacts": return wrap(() => normalizeContact(r));
    case "careTeam": return normalizeCareTeam(item, idx);
    case "medications":
      return type === "Medication" ? [] : wrap(() => normalizeMedication(item, idx, issues));
    case "immunizations": return wrap(() => normalizeImmunization(r));
    case "allergies": return wrap(() => normalizeAllergy(r));
    case "riskFactors":
    case "alerts": return wrap(() => normalizeFlag(r));
    case "problems":
    case "pastProblems": return wrap(() => normalizeCondition(r));
    case "procedures": return wrap(() => normalizeProcedure(r));
    case "advanceDirectives":
    case "otherDocuments": return wrap(() => normalizeDocument(r));
    case "devices": return wrap(() => normalizeDevice(item, idx, issues));
    case "resuscitation":
    case "pregnancy":
    case "cognitiveDisability":
    case "physicalDisability":
    case "functionalStatus": return wrap(() => normalizeObservation(r));
  }
}

function statusFor(items: AnyItem[], emptyReason: string | undefined, referenced: number): SectionStatus {
  const real = items.filter((i) => !("absence" in i && i.absence));
  if (real.length > 0) return "entries";
  const absences = items.flatMap((i) => ("absence" in i && i.absence ? [i.absence] : []));
  if (absences.length > 0) return absences.some((a) => a.kind === "none-known") ? "none-known" : "unavailable";
  if (referenced > 0) return "unresolved";
  switch (emptyReason) {
    case undefined: return "empty-no-reason";
    case "nilknown": return "none-known";
    case "unavailable": return "unavailable";
    case "notasked": return "not-asked";
    case "withheld": return "withheld";
    default: return "other-reason";
  }
}

function emptyReasonCode(section: Json): string | undefined {
  return str(toConcept(section.emptyReason).codings.find((c) => c.code)?.code);
}

function authorNames(composition: IndexedResource, idx: BundleIndex): string[] {
  return arr(composition.resource.author).flatMap((a) => {
    const target = idx.resolve(a, composition);
    const r = target?.resource;
    if (!r) return str(obj(a)?.display) ? [str(obj(a)?.display) as string] : [];
    if (r.resourceType === "PractitionerRole") {
      const p = idx.resolve(r.practitioner, target)?.resource;
      return [normalizeCareTeam({ resource: r, fullUrl: target.fullUrl }, idx)[0]?.name ?? (p ? normalizePatient(p).names[0] ?? "" : "")].filter(Boolean);
    }
    if (r.resourceType === "Organization") return [str(r.name)].filter((s): s is string => !!s);
    if (r.resourceType === "Device") return [str(r.deviceName && objs(r.deviceName)[0]?.name)].filter((s): s is string => !!s);
    return normalizePatient(r).names.slice(0, 1);
  });
}

function fromComposition(comp: IndexedResource, idx: BundleIndex, issues: Issues): PatientSummary {
  const sections = emptySections();
  const other: OtherSection[] = [];
  const used = new Set<Json>();
  for (const s of objs(comp.resource.section)) {
    const code = toConcept(s.code);
    const loinc = code.codings.find((c) => c.system === LOINC && c.code)?.code;
    const key = loinc ? KEY_BY_LOINC.get(loinc) : undefined;
    const refs = objs(s.entry);
    if (!key) {
      other.push({ title: str(s.title), code: loinc ?? code.codings.find((c) => c.code)?.code, count: refs.length });
      continue;
    }
    const items: AnyItem[] = [];
    let resolved = 0;
    for (const ref of refs) {
      const target = idx.resolve(ref, comp);
      if (!target) {
        issues.push({ level: "warning", code: "unresolvedReference", params: { ref: str(ref.reference) ?? "?", from: `Composition.section(${loinc})` } });
        continue;
      }
      resolved += 1;
      used.add(target.resource);
      items.push(...normalizeFor(key, target, idx, issues));
    }
    const prior = sections[key];
    if (prior.status !== "not-documented") issues.push({ level: "warning", code: "duplicateSection", params: { code: loinc ?? "" } });
    const merged = [...prior.items, ...items];
    const real = merged.some((i) => !("absence" in i && i.absence));
    const hasAbsence = merged.some((i) => "absence" in i && i.absence);
    if (real && hasAbsence) issues.push({ level: "warning", code: "contradictoryAbsence", params: { code: loinc ?? "" } });
    (sections[key] as SectionData<AnyItem>) = {
      status: statusFor(merged, emptyReasonCode(s), refs.length - resolved),
      items: merged.filter((i) => !("absence" in i && i.absence) || !real),
      emptyReason: emptyReasonCode(s),
      title: str(s.title),
    };
  }
  const subject = idx.resolve(comp.resource.subject, comp)?.resource;
  if (comp.resource.subject && !subject) issues.push({ level: "warning", code: "unresolvedReference", params: { ref: str(obj(comp.resource.subject)?.reference) ?? "?", from: "Composition.subject" } });
  const fallbackPatient = idx.ofType("Patient")[0]?.resource;
  const patientRes = subject ?? fallbackPatient;
  if (!subject && fallbackPatient) issues.push({ level: "info", code: "patientFromBundle" });
  const referenced = new Set([...used]);
  const supporting = new Set(["Composition", "Patient", "Practitioner", "PractitionerRole", "Organization", "Medication", "Device", "Provenance", "Binary"]);
  const orphan = idx.resources.filter((r) => !referenced.has(r.resource) && !supporting.has(String(r.resource.resourceType))).length;
  if (orphan > 0) issues.push({ level: "info", code: "unreferencedResources", params: { count: orphan } });
  return {
    origin: "composition",
    patient: patientRes ? normalizePatient(patientRes) : undefined,
    composition: {
      title: str(comp.resource.title),
      date: str(comp.resource.date),
      status: str(comp.resource.status),
      type: toConcept(comp.resource.type),
      language: str(comp.resource.language),
      authors: authorNames(comp, idx),
      declaredProfiles: strs(obj(comp.resource.meta)?.profile),
    },
    sections,
    otherSections: other,
    unrenderedTypes: {},
    issues,
  };
}

const hasProfile = (r: Json, fragment: string) => strs(obj(r.meta)?.profile).some((p) => p.includes(fragment));
const INACTIVE = ["inactive", "remission", "resolved"];

/** No Composition (e.g. data fetched from a FHIR server): group resources by type. Absent types are "not documented". */
function fromResources(idx: BundleIndex, issues: Issues): PatientSummary {
  const sections = emptySections();
  const counts = new Map<string, number>();
  const rendered = new Set<Json>();
  const put = (key: SectionKey, source: IndexedResource) => {
    rendered.add(source.resource);
    const items = normalizeFor(key, source, idx, issues);
    const cur = sections[key] as SectionData<AnyItem>;
    cur.items.push(...items);
    cur.status = statusFor(cur.items, undefined, 0);
  };
  const deviceRefs = new Set(idx.ofType("DeviceUseStatement").map((d) => str(obj(d.resource.device)?.reference)));
  for (const item of idx.resources) {
    const r = item.resource;
    const type = String(r.resourceType);
    switch (type) {
      case "AllergyIntolerance": put("allergies", item); break;
      case "Condition": {
        const status = toConcept(r.clinicalStatus).codings[0]?.code;
        put(status && INACTIVE.includes(status) ? "pastProblems" : "problems", item);
        break;
      }
      case "MedicationStatement":
      case "MedicationRequest": put("medications", item); break;
      case "Immunization": put("immunizations", item); break;
      case "Procedure": put("procedures", item); break;
      case "DeviceUseStatement": put("devices", item); break;
      case "Device":
        if (!deviceRefs.has(`Device/${str(r.id)}`) && !deviceRefs.has(item.fullUrl)) put("devices", item);
        break;
      case "RelatedPerson": put("emergencyContacts", item); break;
      case "DocumentReference": put(hasProfile(r, "advance-directive") ? "advanceDirectives" : "otherDocuments", item); break;
      case "Flag": put(hasProfile(r, "flag-risk-to-healthcare-personnel") ? "riskFactors" : "alerts", item); break;
      case "Observation": {
        const code = toConcept(r.code);
        if (hasProfile(r, "observation-resuscitation-status") || conceptHasCode(code, "http://snomed.info/sct", RESUSCITATION_SNOMED)) put("resuscitation", item);
        else if (hasProfile(r, "observation-cognitive-disability")) put("cognitiveDisability", item);
        else if (hasProfile(r, "observation-physical-disability")) put("physicalDisability", item);
        break;
      }
      default: break;
    }
    if (!rendered.has(r) && !["Patient", "Medication"].includes(type)) counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  const patients = idx.ofType("Patient");
  if (patients.length > 1) issues.push({ level: "warning", code: "multiplePatients", params: { count: patients.length } });
  if (patients.length === 0) issues.push({ level: "warning", code: "noPatient" });
  issues.push({ level: "info", code: "noComposition" });
  return {
    origin: "resources",
    patient: patients[0] ? normalizePatient(patients[0].resource) : undefined,
    sections,
    otherSections: [],
    unrenderedTypes: Object.fromEntries(counts),
    issues,
  };
}

/** Builds the viewer model from an already structurally valid Bundle. Never throws. */
export function summarize(bundle: Json): PatientSummary {
  const idx = new BundleIndex(bundle);
  const issues: Issues = [...idx.issues];
  const compositions = idx.ofType("Composition");
  if (compositions.length > 1) issues.push({ level: "warning", code: "multipleCompositions", params: { count: compositions.length } });
  const comp = compositions[0];
  return comp ? fromComposition(comp, idx, issues) : fromResources(idx, issues);
}

const KEYS_BY_TYPE: Record<string, SectionKey[]> = {
  AllergyIntolerance: ["allergies"],
  Condition: ["problems", "pastProblems"],
  MedicationRequest: ["medications"],
  MedicationStatement: ["medications"],
  Immunization: ["immunizations"],
  Procedure: ["procedures"],
  Device: ["devices"],
  DeviceUseStatement: ["devices"],
  DocumentReference: ["advanceDirectives", "otherDocuments"],
  RelatedPerson: ["emergencyContacts"],
  Flag: ["riskFactors", "alerts"],
  Observation: ["resuscitation"],
};

/** A failed server search is not "not documented": mark the affected empty sections as load-failed. */
export function markFailedTypes(summary: PatientSummary, failedTypes: string[]): PatientSummary {
  const sections = { ...summary.sections };
  for (const type of failedTypes) {
    for (const key of KEYS_BY_TYPE[type] ?? []) {
      if (sections[key].status === "not-documented") (sections[key] as SectionData<AnyItem>) = { ...sections[key], status: "load-failed" };
    }
  }
  return { ...summary, sections, issues: [...summary.issues, ...failedTypes.map((type) => ({ level: "warning" as const, code: "fetchFailed", params: { type } }))] };
}
