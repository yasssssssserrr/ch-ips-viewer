import type { BundleIndex, IndexedResource } from "./bundle";
import { conceptHasCode, isEmptyConcept, toConcept } from "./concept";
import type {
  Absence, Allergy, CareTeamMember, Concept, Condition, Contact, DeviceItem, Dosage, DocumentItem, FlagItem,
  Immunization, Medication, ObservationItem, ParseIssue, PatientInfo, Procedure, Timing,
} from "./model";
import { arr, num, obj, objs, str, strs, type Json } from "./read";

const SNOMED = "http://snomed.info/sct";
const IPS_ABSENT = "http://hl7.org/fhir/uv/ips/CodeSystem/absent-unknown-uv-ips";

/**
 * SNOMED CT concepts that mean "no known <x>": the roots of the IPS 2.0.0 allergy and problem value sets
 * (716186003, 160245001) and the three well-known "no known ... allergy" children.
 */
const SNOMED_NONE_KNOWN = ["716186003", "409137002", "429625007", "428607008", "160245001"];
// Legacy IPS 1.x code system, not part of the IPS 2.0.0 package; tolerated on input.
const IPS_NONE_KNOWN = ["no-known-problems", "no-known-allergies", "no-known-medications", "no-known-immunizations", "no-known-devices"];
const IPS_UNKNOWN = ["no-problem-info", "no-allergy-info", "no-medication-info", "no-immunization-info", "no-device-info"];
// data-absent-reason codes that assert "nothing" instead of "no information".
const DAR_NONE = ["not-applicable", "asked-declined-none", "negative-infinity"];

export type Collector = { push: (issue: ParseIssue) => void };

export function absenceOf(concept: Concept): Absence | undefined {
  if (conceptHasCode(concept, SNOMED, ...SNOMED_NONE_KNOWN)) return { kind: "none-known", concept };
  if (conceptHasCode(concept, IPS_ABSENT, ...IPS_NONE_KNOWN)) return { kind: "none-known", concept };
  if (conceptHasCode(concept, IPS_ABSENT, ...IPS_UNKNOWN)) return { kind: "unknown", concept };
  if (concept.dataAbsentReason) {
    return { kind: DAR_NONE.includes(concept.dataAbsentReason) ? "none-known" : "unknown", concept };
  }
  if (isEmptyConcept(concept)) return { kind: "unknown", concept };
  return undefined;
}

const dateOf = (r: Json, ...keys: string[]) => keys.map((k) => str(r[k])).find((v) => v !== undefined);

function periodText(p: unknown): string | undefined {
  const o = obj(p);
  if (!o) return undefined;
  const start = str(o.start);
  const end = str(o.end);
  return start || end ? `${start ?? ""}/${end ?? ""}` : undefined;
}

const codeText = (r: Json, key: string) => toConcept(r[key]);
const optionalConcept = (raw: unknown): Concept | undefined => {
  const c = toConcept(raw);
  return isEmptyConcept(c) && !c.dataAbsentReason ? undefined : c;
};

function humanName(n: Json): string | undefined {
  const text = str(n.text);
  if (text) return text;
  const parts = [...strs(n.prefix), ...strs(n.given), str(n.family), ...strs(n.suffix)];
  return parts.length ? parts.join(" ") : undefined;
}
const names = (v: unknown) => {
  const list = objs(v);
  // official names first, the rest after, so the headline is the legal name
  list.sort((a, b) => Number(b.use === "official") - Number(a.use === "official"));
  return list.map(humanName).filter((s): s is string => !!s);
};
const phones = (v: unknown) => objs(v).flatMap((t) => (t.system === "phone" && str(t.value) ? [str(t.value) as string] : []));

export function normalizePatient(r: Json): PatientInfo {
  const address = objs(r.address).map((a) =>
    [...strs(a.line), [str(a.postalCode), str(a.city)].filter(Boolean).join(" "), str(a.country)].filter(Boolean).join(", "),
  );
  const preferred = objs(r.communication).find((c) => c.preferred === true) ?? undefined;
  return {
    id: str(r.id),
    names: names(r.name),
    birthDate: str(r.birthDate),
    gender: str(r.gender),
    identifiers: objs(r.identifier).flatMap((i) =>
      str(i.value) ? [{ system: str(i.system), value: str(i.value) as string, label: str(i.type && obj(i.type)?.text) }] : [],
    ),
    addresses: address.filter(Boolean),
    telecoms: objs(r.telecom).flatMap((t) => (str(t.value) ? [{ system: str(t.system), value: str(t.value) as string }] : [])),
    preferredLanguage: preferred ? optionalConcept(preferred.language) : undefined,
  };
}

export function normalizeAllergy(r: Json): Allergy {
  const concept = codeText(r, "code");
  return {
    id: str(r.id),
    concept,
    type: str(r.type),
    categories: strs(r.category),
    criticality: str(r.criticality),
    clinicalStatus: optionalConcept(r.clinicalStatus),
    verificationStatus: optionalConcept(r.verificationStatus),
    reactions: objs(r.reaction).map((x) => ({
      manifestations: arr(x.manifestation).map(toConcept),
      severity: str(x.severity),
      description: str(x.description),
    })),
    recordedDate: str(r.recordedDate),
    onset: dateOf(r, "onsetDateTime", "onsetString") ?? periodText(r.onsetPeriod),
    absence: absenceOf(concept),
  };
}

export function normalizeCondition(r: Json): Condition {
  const concept = codeText(r, "code");
  return {
    id: str(r.id),
    concept,
    clinicalStatus: optionalConcept(r.clinicalStatus),
    verificationStatus: optionalConcept(r.verificationStatus),
    severity: optionalConcept(r.severity),
    onset: dateOf(r, "onsetDateTime", "onsetString") ?? periodText(r.onsetPeriod),
    abatement: dateOf(r, "abatementDateTime", "abatementString"),
    recordedDate: str(r.recordedDate),
    absence: absenceOf(concept),
  };
}

function quantityText(q: unknown): string | undefined {
  const o = obj(q);
  const v = o ? num(o.value) : undefined;
  return o && v !== undefined ? [v, str(o.unit) ?? str(o.code)].filter((x) => x !== undefined).join(" ") : undefined;
}

function normalizeDosage(d: Json): Dosage {
  const repeat = obj(obj(d.timing)?.repeat) ?? {};
  const timing: Timing = {
    when: strs(repeat.when),
    frequency: num(repeat.frequency),
    period: num(repeat.period),
    periodUnit: str(repeat.periodUnit),
    code: optionalConcept(obj(d.timing)?.code),
  };
  const rate = objs(d.doseAndRate)[0];
  const range = obj(rate?.doseRange);
  const dose =
    quantityText(rate?.doseQuantity) ??
    (range ? [quantityText(range.low), quantityText(range.high)].filter(Boolean).join(" – ") || undefined : undefined);
  return {
    text: str(d.text),
    dose,
    timing,
    route: optionalConcept(d.route),
    asNeeded: d.asNeededBoolean === true || !!optionalConcept(d.asNeededCodeableConcept),
    instructions: [str(d.patientInstruction), ...arr(d.additionalInstruction).map((c) => toConcept(c).text)].filter((s): s is string => !!s),
  };
}

export function normalizeMedication(item: IndexedResource, idx: BundleIndex, issues: Collector): Medication {
  const r = item.resource;
  let name = toConcept(r.medicationCodeableConcept);
  let form: Concept | undefined;
  let strength: string | undefined;
  const ref = obj(r.medicationReference);
  if (ref) {
    const med = idx.resolve(ref, item)?.resource;
    if (med) {
      name = toConcept(med.code);
      form = optionalConcept(med.form);
      const num0 = objs(med.ingredient)[0];
      const n = obj(obj(num0?.strength)?.numerator);
      const dnm = obj(obj(num0?.strength)?.denominator);
      strength = n ? [quantityText(n), dnm && quantityText(dnm) ? `/ ${quantityText(dnm)}` : ""].join(" ").trim() || undefined : undefined;
    } else {
      issues.push({ level: "warning", code: "unresolvedReference", params: { ref: str(ref.reference) ?? "?", from: `${String(r.resourceType)}/${str(r.id) ?? "?"}` } });
      const display = str(ref.display);
      name = display ? { text: display, codings: [], designations: [] } : name;
    }
  }
  const status = str(r.status);
  const reasons = [...arr(r.reasonCode).map(toConcept), ...arr(r.reasonReference).flatMap((x) => {
    const target = idx.resolve(x, item)?.resource;
    return target && target.code ? [toConcept(target.code)] : [];
  })];
  const dosages = objs(r.dosage ?? r.dosageInstruction).map(normalizeDosage);
  return {
    id: str(r.id),
    resourceType: String(r.resourceType),
    name,
    form,
    strength,
    status,
    dosages,
    reasons: reasons.filter((c) => !isEmptyConcept(c)),
    period: periodText(r.effectivePeriod) ?? dateOf(r, "effectiveDateTime", "authoredOn", "dateAsserted"),
    absence: absenceOf(name),
  };
}

export function normalizeImmunization(r: Json): Immunization {
  const vaccine = toConcept(r.vaccineCode);
  const protocol = objs(r.protocolApplied)[0];
  return {
    id: str(r.id),
    vaccine,
    status: str(r.status),
    date: dateOf(r, "occurrenceDateTime", "occurrenceString"),
    lotNumber: str(r.lotNumber),
    doseNumber: num(protocol?.doseNumberPositiveInt),
    targetDiseases: arr(protocol?.targetDisease).map(toConcept),
    absence: absenceOf(vaccine),
  };
}

export function normalizeProcedure(r: Json): Procedure {
  const concept = codeText(r, "code");
  return { id: str(r.id), concept, status: str(r.status), date: dateOf(r, "performedDateTime", "performedString") ?? periodText(r.performedPeriod), absence: absenceOf(concept) };
}

export function normalizeDevice(item: IndexedResource, idx: BundleIndex, issues: Collector): DeviceItem {
  const r = item.resource;
  const isStatement = r.resourceType === "DeviceUseStatement";
  let deviceRes: Json | undefined = isStatement ? undefined : r;
  if (isStatement) {
    deviceRes = idx.resolve(r.device, item)?.resource;
    if (!deviceRes && obj(r.device)) {
      issues.push({ level: "warning", code: "unresolvedReference", params: { ref: str(obj(r.device)?.reference) ?? "?", from: `DeviceUseStatement/${str(r.id) ?? "?"}` } });
    }
  }
  const concept = deviceRes ? toConcept(deviceRes.type) : { codings: [], designations: [] };
  const udi = str(objs(deviceRes?.udiCarrier)[0]?.carrierHRF) ?? str(objs(deviceRes?.udiCarrier)[0]?.deviceIdentifier);
  return {
    id: str(r.id),
    concept,
    status: str(r.status),
    bodySite: optionalConcept(r.bodySite),
    date: dateOf(r, "timingDateTime", "recordedOn"),
    udi,
    mriSafety: optionalConcept(objs(deviceRes?.safety)[0]),
    absence: absenceOf(concept),
  };
}

export function normalizeObservation(r: Json): ObservationItem {
  const concept = codeText(r, "code");
  const value = optionalConcept(r.valueCodeableConcept);
  const q = quantityText(r.valueQuantity);
  return {
    id: str(r.id),
    concept,
    value,
    valueText: str(r.valueString) ?? q ?? (typeof r.valueBoolean === "boolean" ? String(r.valueBoolean) : undefined),
    date: dateOf(r, "effectiveDateTime", "issued") ?? periodText(r.effectivePeriod),
    status: str(r.status),
    // dataAbsentReason on the observation itself means "no value", never a negative finding
    absence: r.dataAbsentReason ? { kind: "unknown", concept: toConcept(r.dataAbsentReason) } : value ? absenceOf(value) : undefined,
  };
}

/** Only http(s) links survive: attachment URLs come from untrusted data and end up in an `href`. */
const safeUrl = (u: string | undefined) => (u && /^https?:\/\//i.test(u) ? u : undefined);

export function normalizeDocument(r: Json): DocumentItem {
  const attachment = obj(objs(r.content)[0]?.attachment);
  return {
    id: str(r.id),
    type: optionalConcept(r.type),
    description: str(r.description) ?? str(attachment?.title),
    date: dateOf(r, "date"),
    status: str(r.status),
    url: safeUrl(str(attachment?.url)),
    contentType: str(attachment?.contentType),
  };
}

export function normalizeContact(r: Json): Contact {
  return {
    id: str(r.id),
    names: names(r.name),
    relationships: arr(r.relationship).map(toConcept),
    phones: phones(r.telecom),
    emails: objs(r.telecom).flatMap((t) => (t.system === "email" && str(t.value) ? [str(t.value) as string] : [])),
    preferredLanguage: optionalConcept((objs(r.communication).find((c) => c.preferred === true) ?? objs(r.communication)[0])?.language),
  };
}

export function normalizeCareTeam(item: IndexedResource, idx: BundleIndex): CareTeamMember[] {
  const r = item.resource;
  if (r.resourceType === "Practitioner") {
    return [{ id: str(r.id), name: names(r.name)[0] ?? "", phones: phones(r.telecom) }];
  }
  if (r.resourceType === "PractitionerRole") {
    const practitioner = idx.resolve(r.practitioner, item)?.resource;
    const org = idx.resolve(r.organization, item)?.resource;
    return [{
      id: str(r.id),
      name: (practitioner ? names(practitioner.name)[0] : str(obj(r.practitioner)?.display)) ?? "",
      role: optionalConcept(arr(r.code)[0]),
      organization: str(org?.name) ?? str(obj(r.organization)?.display),
      phones: phones(r.telecom),
    }];
  }
  return [];
}

export function normalizeFlag(r: Json): FlagItem {
  return {
    id: str(r.id),
    concept: codeText(r, "code"),
    status: str(r.status),
    categories: arr(r.category).map(toConcept),
    period: periodText(r.period),
    isRiskToStaff: arr(obj(r.meta)?.profile).some((p) => typeof p === "string" && p.includes("ch-emr-flag-risk-to-healthcare-personnel")),
  };
}
