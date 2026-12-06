// Frontend models. The presentation layer only ever sees these, never raw FHIR.

export interface Designation {
  language: string;
  value: string;
}

export interface Coding {
  system?: string;
  code?: string;
  display?: string;
}

/** A CodeableConcept with everything needed to localise it later. Codes are never dropped. */
export interface Concept {
  text?: string;
  codings: Coding[];
  /** Translations from the translation extension or a (non-standard but common) designation array. */
  designations: Designation[];
  /** data-absent-reason code, when the concept stands for "no value" rather than a clinical code. */
  dataAbsentReason?: string;
}

export type IssueLevel = "error" | "warning" | "info";
export interface ParseIssue {
  level: IssueLevel;
  /** Key under `issues.` in the translation files. */
  code: string;
  params?: Record<string, string | number>;
}

/**
 * Explicit "nothing" statements. `none-known` is a positive assertion by the source ("no known allergies");
 * `unknown` says the source has no information. Neither is the same as a section that is simply missing.
 */
export type AbsenceKind = "none-known" | "unknown";

export interface Absence {
  kind: AbsenceKind;
  concept?: Concept;
}

export interface PatientInfo {
  id?: string;
  names: string[];
  birthDate?: string;
  gender?: string;
  identifiers: { system?: string; value: string; label?: string }[];
  addresses: string[];
  telecoms: { system?: string; value: string }[];
  preferredLanguage?: Concept;
}

export interface Allergy {
  id?: string;
  concept: Concept;
  type?: string;
  categories: string[];
  criticality?: string;
  clinicalStatus?: Concept;
  verificationStatus?: Concept;
  reactions: { manifestations: Concept[]; severity?: string; description?: string }[];
  recordedDate?: string;
  onset?: string;
  absence?: Absence;
}

export interface Condition {
  id?: string;
  concept: Concept;
  clinicalStatus?: Concept;
  verificationStatus?: Concept;
  severity?: Concept;
  onset?: string;
  abatement?: string;
  recordedDate?: string;
  absence?: Absence;
}

export interface Timing {
  when: string[];
  frequency?: number;
  period?: number;
  periodUnit?: string;
  code?: Concept;
}

export interface Dosage {
  text?: string;
  dose?: string;
  timing: Timing;
  route?: Concept;
  asNeeded: boolean;
  instructions: string[];
}

export interface Medication {
  id?: string;
  resourceType: string;
  name: Concept;
  form?: Concept;
  strength?: string;
  status?: string;
  dosages: Dosage[];
  reasons: Concept[];
  period?: string;
  absence?: Absence;
}

export interface Immunization {
  id?: string;
  vaccine: Concept;
  status?: string;
  date?: string;
  lotNumber?: string;
  doseNumber?: number;
  targetDiseases: Concept[];
  absence?: Absence;
}

export interface Procedure {
  id?: string;
  concept: Concept;
  status?: string;
  date?: string;
  absence?: Absence;
}

export interface DeviceItem {
  id?: string;
  concept: Concept;
  status?: string;
  bodySite?: Concept;
  date?: string;
  udi?: string;
  mriSafety?: Concept;
  absence?: Absence;
}

/** Observation-like entry: resuscitation status, disabilities, pregnancy, functional status. */
export interface ObservationItem {
  id?: string;
  concept: Concept;
  value?: Concept;
  valueText?: string;
  date?: string;
  status?: string;
  absence?: Absence;
}

export interface DocumentItem {
  id?: string;
  type?: Concept;
  description?: string;
  date?: string;
  status?: string;
  /** Only http(s) URLs are kept; anything else is dropped at normalisation. */
  url?: string;
  contentType?: string;
}

export interface Contact {
  id?: string;
  names: string[];
  relationships: Concept[];
  phones: string[];
  emails: string[];
  preferredLanguage?: Concept;
}

export interface CareTeamMember {
  id?: string;
  name: string;
  role?: Concept;
  organization?: string;
  phones: string[];
}

export interface FlagItem {
  id?: string;
  concept: Concept;
  status?: string;
  categories: Concept[];
  period?: string;
  isRiskToStaff: boolean;
}
