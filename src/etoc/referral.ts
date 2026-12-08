import { BundleIndex } from "@/fhir/bundle";
import { isObj, objs, str, strs, type Json } from "@/fhir/read";
import type { ValidationReport } from "@/validation/client";

export type ReferralPriority = "routine" | "urgent" | "asap" | "stat";
export type QueueStatus = "received" | "accepted" | "scheduled";

export interface ReferralForm {
  placerOrderId: string;
  patientFamily: string;
  patientGiven: string;
  patientBirthDate: string;
  patientGender: "female" | "male" | "other" | "unknown";
  gpName: string;
  gpClinic: string;
  specialistName: string;
  specialistOrg: string;
  priority: ReferralPriority;
  serviceRequestText: string;
  reasonText: string;
  primaryDiagnosis: string;
  allergyText: string;
  medicationText: string;
  note: string;
}

export interface ReferralQueueItem {
  id: string;
  createdAt: string;
  status: QueueStatus;
  bundle: Json;
  report?: ValidationReport;
}

export interface ReferralMeta {
  patientName: string;
  serviceRequestText: string;
  reasonText: string;
  priority: string;
  gpLabel: string;
  specialistLabel: string;
  note: string;
}

export const FAILING_DEMO_FORM: ReferralForm = {
  placerOrderId: "",
  patientFamily: "Ufferer",
  patientGiven: "Susanna",
  patientBirthDate: "1970-03-14",
  patientGender: "female",
  gpName: "Dr. med. Anna Keller",
  gpClinic: "Hausarztpraxis Limmat",
  specialistName: "Dr. med. Lukas Meier",
  specialistOrg: "Kantonsspital Kardiologie",
  priority: "urgent",
  serviceRequestText: "Cardiology evaluation for exertional chest pain",
  reasonText: "Suspected stable angina pectoris",
  primaryDiagnosis: "Exertional chest pain (I20.8)",
  allergyText: "Penicillin",
  medicationText: "Aspirin Cardio 100 mg daily",
  note: "Please evaluate for stress ECG / coronary workup.",
};

export const VALID_DEMO_FORM: ReferralForm = {
  ...FAILING_DEMO_FORM,
  placerOrderId: "REF-2026-001",
};

const QUEUE_KEY = "ch-ips-viewer.etoc-queue";
const RECEIVER_EXT = "http://fhir.ch/ig/ch-orf/StructureDefinition/ch-orf-receiver";
const VALID_STATUSES = new Set<QueueStatus>(["received", "accepted", "scheduled"]);

const urnUuid = () => `urn:uuid:${crypto.randomUUID().toLowerCase()}`;

const splitName = (full: string): { prefix?: string[]; given?: string[]; family: string } | undefined => {
  const cleaned = full.trim();
  if (!cleaned) return undefined;
  const hasDr = cleaned.toLowerCase().startsWith("dr. med.");
  const rest = (hasDr ? cleaned.slice(8) : cleaned).trim();
  const parts = rest.split(/\s+/).filter(Boolean);
  const family = parts.pop();
  if (!family) return undefined;
  return {
    ...(hasDr ? { prefix: ["Dr. med."] } : {}),
    ...(parts.length ? { given: parts } : {}),
    family,
  };
};

export function buildEtocReferralBundle(form: ReferralForm): Json {
  const now = new Date().toISOString();
  const compUrl = urnUuid();
  const qUrl = urnUuid();
  const qrUrl = urnUuid();
  const srUrl = urnUuid();
  const patUrl = urnUuid();
  const rxRoleUrl = urnUuid();
  const txRoleUrl = urnUuid();
  const rxPracUrl = urnUuid();
  const rxOrgUrl = urnUuid();
  const txPracUrl = urnUuid();
  const txOrgUrl = urnUuid();
  const condUrl = urnUuid();
  const allergyUrl = urnUuid();
  const medUrl = urnUuid();

  const sections: Json[] = [
    {
      title: "Order-Referral",
      code: { coding: [{ system: "http://loinc.org", code: "93037-0" }] },
      entry: [{ reference: qUrl }, { reference: qrUrl }, { reference: srUrl }],
    },
  ];
  const extraEntries: { fullUrl: string; resource: Json }[] = [];

  if (form.primaryDiagnosis.trim()) {
    sections.push({
      title: "Problems",
      code: { coding: [{ system: "http://loinc.org", code: "11450-4" }] },
      entry: [{ reference: condUrl }],
    });
    extraEntries.push({
      fullUrl: condUrl,
      resource: {
        resourceType: "Condition",
        meta: { profile: ["http://fhir.ch/ig/ch-etoc/StructureDefinition/ch-etoc-primary-diagnosis"] },
        clinicalStatus: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: "active" }] },
        category: [{ coding: [{ system: "http://fhir.ch/ig/ch-etoc/CodeSystem/ch-etoc-conditioncategory", code: "primary-diagnosis" }] }],
        code: { text: form.primaryDiagnosis.trim() },
        subject: { reference: patUrl },
      },
    });
  }

  if (form.allergyText.trim()) {
    sections.push({
      title: "Allergies",
      code: { coding: [{ system: "http://loinc.org", code: "48765-2" }] },
      entry: [{ reference: allergyUrl }],
    });
    extraEntries.push({
      fullUrl: allergyUrl,
      resource: {
        resourceType: "AllergyIntolerance",
        meta: { profile: ["http://fhir.ch/ig/ch-etoc/StructureDefinition/ch-etoc-allergyintolerance"] },
        clinicalStatus: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical", code: "active" }] },
        criticality: "high",
        code: { text: form.allergyText.trim() },
        patient: { reference: patUrl },
      },
    });
  }

  if (form.medicationText.trim()) {
    sections.push({
      title: "Medications",
      code: { coding: [{ system: "http://loinc.org", code: "10160-0" }] },
      entry: [{ reference: medUrl }],
    });
    extraEntries.push({
      fullUrl: medUrl,
      resource: {
        resourceType: "MedicationStatement",
        status: "active",
        medicationCodeableConcept: { text: form.medicationText.trim() },
        subject: { reference: patUrl },
      },
    });
  }

  const serviceRequest: Json = {
    resourceType: "ServiceRequest",
    meta: { profile: ["http://fhir.ch/ig/ch-etoc/StructureDefinition/ch-etoc-servicerequest"] },
    // Omitted when blank so CH eTOC validation flags the missing required placerOrderIdentifier
    ...(form.placerOrderId.trim()
      ? {
          identifier: [
            {
              type: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/v2-0203", code: "PLAC" }] },
              system: "urn:oid:2.999.1.2.3",
              value: form.placerOrderId.trim(),
            },
          ],
        }
      : {}),
    status: "active",
    intent: "order",
    priority: form.priority,
    ...(form.serviceRequestText.trim() ? { code: { text: form.serviceRequestText.trim() } } : {}),
    subject: { reference: patUrl },
    requester: { reference: txRoleUrl },
    ...(form.reasonText.trim() ? { reasonCode: [{ text: form.reasonText.trim() }] } : {}),
    ...(form.primaryDiagnosis.trim() ? { reasonReference: [{ reference: condUrl }] } : {}),
    ...(form.note.trim() ? { note: [{ text: form.note.trim() }] } : {}),
  };

  const patientName: Json = {
    ...(form.patientFamily.trim() ? { family: form.patientFamily.trim() } : {}),
    ...(form.patientGiven.trim() ? { given: [form.patientGiven.trim()] } : {}),
  };
  const specialistName = splitName(form.specialistName);
  const gpName = splitName(form.gpName);

  return {
    resourceType: "Bundle",
    meta: { profile: ["http://fhir.ch/ig/ch-etoc/StructureDefinition/ch-etoc-document"] },
    identifier: { system: "urn:ietf:rfc:3986", value: urnUuid() },
    type: "document",
    timestamp: now,
    entry: [
      {
        fullUrl: compUrl,
        resource: {
          resourceType: "Composition",
          meta: { profile: ["http://fhir.ch/ig/ch-etoc/StructureDefinition/ch-etoc-composition"] },
          text: { status: "additional", div: "<div xmlns=\"http://www.w3.org/1999/xhtml\">CH eTOC Referral</div>" },
          extension: [{ url: RECEIVER_EXT, valueReference: { reference: rxRoleUrl } }],
          status: "final",
          type: { coding: [{ system: "http://snomed.info/sct", code: "371535009", display: "Transfer of care report" }] },
          category: [{ coding: [{ system: "http://snomed.info/sct", code: "721927009", display: "Referral note" }] }],
          subject: { reference: patUrl },
          date: now,
          author: [{ reference: txRoleUrl }],
          title: "Zuweisungsschreiben",
          section: sections,
        },
      },
      {
        fullUrl: qUrl,
        resource: {
          resourceType: "Questionnaire",
          meta: { profile: ["http://fhir.ch/ig/ch-orf/StructureDefinition/ch-orf-questionnaire"] },
          url: "http://fhir.ch/ig/ch-etoc/Questionnaire/QuestionnaireEtoc",
          status: "active",
        },
      },
      {
        fullUrl: qrUrl,
        resource: {
          resourceType: "QuestionnaireResponse",
          meta: { profile: ["http://fhir.ch/ig/ch-orf/StructureDefinition/ch-orf-questionnaireresponse"] },
          questionnaire: "http://fhir.ch/ig/ch-etoc/Questionnaire/QuestionnaireEtoc",
          status: "completed",
          subject: { reference: patUrl },
        },
      },
      { fullUrl: srUrl, resource: serviceRequest },
      {
        fullUrl: patUrl,
        resource: {
          resourceType: "Patient",
          meta: { profile: ["http://fhir.ch/ig/ch-core/StructureDefinition/ch-core-patient"] },
          ...(Object.keys(patientName).length ? { name: [patientName] } : {}),
          gender: form.patientGender,
          ...(form.patientBirthDate.trim() ? { birthDate: form.patientBirthDate.trim() } : {}),
        },
      },
      {
        fullUrl: rxRoleUrl,
        resource: {
          resourceType: "PractitionerRole",
          meta: { profile: ["http://fhir.ch/ig/ch-core/StructureDefinition/ch-core-practitionerrole"] },
          practitioner: { reference: rxPracUrl },
          organization: { reference: rxOrgUrl },
        },
      },
      {
        fullUrl: txRoleUrl,
        resource: {
          resourceType: "PractitionerRole",
          meta: { profile: ["http://fhir.ch/ig/ch-core/StructureDefinition/ch-core-practitionerrole"] },
          practitioner: { reference: txPracUrl },
          organization: { reference: txOrgUrl },
        },
      },
      {
        fullUrl: rxPracUrl,
        resource: {
          resourceType: "Practitioner",
          meta: { profile: ["http://fhir.ch/ig/ch-core/StructureDefinition/ch-core-practitioner"] },
          ...(specialistName ? { name: [specialistName] } : {}),
        },
      },
      {
        fullUrl: rxOrgUrl,
        resource: {
          resourceType: "Organization",
          meta: { profile: ["http://fhir.ch/ig/ch-core/StructureDefinition/ch-core-organization"] },
          ...(form.specialistOrg.trim() ? { name: form.specialistOrg.trim() } : {}),
        },
      },
      {
        fullUrl: txPracUrl,
        resource: {
          resourceType: "Practitioner",
          meta: { profile: ["http://fhir.ch/ig/ch-core/StructureDefinition/ch-core-practitioner"] },
          ...(gpName ? { name: [gpName] } : {}),
        },
      },
      {
        fullUrl: txOrgUrl,
        resource: {
          resourceType: "Organization",
          meta: { profile: ["http://fhir.ch/ig/ch-core/StructureDefinition/ch-core-organization"] },
          ...(form.gpClinic.trim() ? { name: form.gpClinic.trim() } : {}),
        },
      },
      ...extraEntries,
    ],
  };
}

const fmtHumanName = (nameArr: unknown): string => {
  const first = objs(nameArr)[0];
  if (!first) return "";
  return [...strs(first.prefix), ...strs(first.given), str(first.family)].filter(Boolean).join(" ");
};

const roleLabel = (index: BundleIndex, ref: unknown, from?: { resource: Json; fullUrl?: string }): string => {
  const target = index.resolve(ref, from);
  if (!target) return "";
  const r = target.resource;
  if (r.resourceType === "Practitioner") return fmtHumanName(r.name);
  if (r.resourceType === "Organization") return str(r.name) ?? "";
  if (r.resourceType === "PractitionerRole") {
    const prac = index.resolve(r.practitioner, target)?.resource;
    const org = index.resolve(r.organization, target)?.resource;
    return [fmtHumanName(prac?.name), str(org?.name)].filter(Boolean).join(" · ");
  }
  return "";
};

export function extractReferralMeta(bundle: Json): ReferralMeta {
  const index = new BundleIndex(bundle);
  const comp = index.ofType("Composition")[0];
  const sr = index.ofType("ServiceRequest")[0];
  const pat = index.resolve(comp?.resource.subject, comp) ?? index.resolve(sr?.resource.subject, sr) ?? index.ofType("Patient")[0];

  const receiverExt = objs(comp?.resource.extension).find((e) => str(e.url) === RECEIVER_EXT);
  const requesterRef = sr?.resource.requester ?? objs(comp?.resource.author)[0];

  const code = isObj(sr?.resource.code) ? str(sr.resource.code.text) : undefined;
  const reason = objs(sr?.resource.reasonCode).map((c) => str(c.text)).find(Boolean) ?? "";
  const note = objs(sr?.resource.note).map((n) => str(n.text)).find(Boolean) ?? "";

  return {
    patientName: fmtHumanName(pat?.resource.name) || "Unknown patient",
    serviceRequestText: code || "Referral",
    reasonText: reason,
    priority: str(sr?.resource.priority) || "routine",
    gpLabel: roleLabel(index, requesterRef, sr ?? comp),
    specialistLabel: roleLabel(index, receiverExt?.valueReference, comp),
    note,
  };
}

const SEED_QUEUE: ReferralQueueItem[] = [
  {
    id: "seed-100",
    createdAt: "2026-12-08T09:15:00.000Z",
    status: "received",
    bundle: buildEtocReferralBundle({
      placerOrderId: "REF-2026-100",
      patientFamily: "Muster",
      patientGiven: "Hans",
      patientBirthDate: "1962-11-03",
      patientGender: "male",
      gpName: "Dr. med. Eva Weber",
      gpClinic: "Praxis am See",
      specialistName: "Dr. med. Lukas Meier",
      specialistOrg: "Kantonsspital Kardiologie",
      priority: "routine",
      serviceRequestText: "Transthoracic echocardiography follow-up",
      reasonText: "Mild aortic stenosis follow-up",
      primaryDiagnosis: "Aortic valve stenosis (I35.0)",
      allergyText: "Sulfonamides",
      medicationText: "Atorvastatin 20 mg once daily",
      note: "Annual echo requested.",
    }),
  },
];

function isQueueItem(v: unknown): v is ReferralQueueItem {
  return (
    isObj(v) &&
    typeof v.id === "string" &&
    v.id.length > 0 &&
    typeof v.createdAt === "string" &&
    typeof v.status === "string" &&
    VALID_STATUSES.has(v.status as QueueStatus) &&
    isObj(v.bundle) &&
    v.bundle.resourceType === "Bundle"
  );
}

export function loadReferralQueue(): ReferralQueueItem[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return SEED_QUEUE;
    const parsed = JSON.parse(raw);
    const valid = Array.isArray(parsed) ? parsed.filter(isQueueItem) : [];
    return valid.length > 0 ? valid : SEED_QUEUE;
  } catch {
    return SEED_QUEUE;
  }
}

export function saveReferralQueue(items: ReferralQueueItem[]): void {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  } catch {
    /* storage unavailable */
  }
}
