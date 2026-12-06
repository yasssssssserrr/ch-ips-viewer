import type { Coding, Concept, Designation } from "./model";
import { arr, isObj, objs, str, type Json } from "./read";

const TRANSLATION = "http://hl7.org/fhir/StructureDefinition/translation";
const DATA_ABSENT = "http://hl7.org/fhir/StructureDefinition/data-absent-reason";

/** Translations carried by the FHIR translation extension on a primitive's `_element`. */
function translations(primitiveExtension: unknown): Designation[] {
  const out: Designation[] = [];
  for (const ext of objs(isObj(primitiveExtension) ? primitiveExtension.extension : undefined)) {
    if (ext.url !== TRANSLATION) continue;
    const parts = objs(ext.extension);
    const language = str(parts.find((p) => p.url === "lang")?.valueCode);
    const value = str(parts.find((p) => p.url === "content")?.valueString);
    if (language && value) out.push({ language, value });
  }
  return out;
}

function codingDesignations(coding: Json): Designation[] {
  // `designation` is not an R4 Coding element, but terminology exports and several Swiss
  // examples carry it. Tolerated on input, never required.
  const direct = objs(coding.designation).flatMap((d) => {
    const language = str(d.language);
    const value = str(d.value);
    return language && value ? [{ language, value }] : [];
  });
  return [...direct, ...translations(coding._display)];
}

export function toConcept(raw: unknown): Concept {
  if (!isObj(raw)) return { codings: [], designations: [] };
  const codings: Coding[] = [];
  const designations: Designation[] = [...translations(raw._text)];
  for (const c of objs(raw.coding)) {
    codings.push({ system: str(c.system), code: str(c.code), display: str(c.display) });
    designations.push(...codingDesignations(c));
  }
  const absent = objs(raw.extension).find((e) => e.url === DATA_ABSENT);
  return { text: str(raw.text), codings, designations, dataAbsentReason: str(absent?.valueCode) };
}

/** A CodeableConcept made only of a data-absent-reason, or an empty one, carries no clinical content. */
export function isEmptyConcept(c: Concept): boolean {
  return !c.text && c.codings.every((k) => !k.code && !k.display);
}

const SYSTEM_NAMES: Record<string, string> = {
  "http://snomed.info/sct": "SNOMED CT",
  "http://loinc.org": "LOINC",
  "http://www.whocc.no/atc": "ATC",
  "http://hl7.org/fhir/sid/icd-10": "ICD-10",
  "http://fhir.de/CodeSystem/bfarm/icd-10-gm": "ICD-10-GM",
  "http://hl7.org/fhir/sid/ndc": "NDC",
  "http://www.nlm.nih.gov/research/umls/rxnorm": "RxNorm",
  "urn:ietf:bcp:47": "BCP 47",
};

export function systemLabel(system: string | undefined): string {
  if (!system) return "";
  const bare = system.split("|")[0] ?? system;
  return SYSTEM_NAMES[bare] ?? bare.replace(/^https?:\/\//, "");
}

const primary = (tag: string) => tag.toLowerCase().split("-")[0];

export interface ResolvedConcept {
  /** Text in the selected language if the source provides it, otherwise the original text. */
  label?: string;
  /** True when `label` is the selected language's own wording, not the fallback. */
  localised: boolean;
  /** Original codes, always kept so the reader can verify a label. */
  codes: { system: string; code: string }[];
}

/**
 * Picks the label for `language`. Never translates: if the source offers no wording in that language,
 * the original text (or first display) is returned unchanged.
 */
export function resolveConcept(concept: Concept | undefined, language: string): ResolvedConcept {
  if (!concept) return { localised: false, codes: [] };
  const want = primary(language);
  const exact = (list: Designation[]) =>
    list.find((d) => d.language.toLowerCase() === language.toLowerCase()) ??
    list.find((d) => primary(d.language) === want);
  const translated = exact(concept.designations)?.value;
  const original = concept.text ?? concept.codings.find((c) => c.display)?.display;
  const codes = concept.codings.flatMap((c) => (c.code ? [{ system: systemLabel(c.system), code: c.code }] : []));
  return { label: translated ?? original, localised: translated !== undefined, codes };
}

export const conceptHasCode = (c: Concept | undefined, system: string, ...codes: string[]) =>
  !!c?.codings.some((k) => k.system === system && k.code !== undefined && codes.includes(k.code));

export const firstCode = (c: Concept | undefined, system?: string) =>
  c?.codings.find((k) => k.code && (!system || k.system === system))?.code;

export const allArr = arr;
