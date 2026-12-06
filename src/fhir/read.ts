// Defensive accessors: FHIR input is untrusted JSON, so nothing is assumed about its shape.
export type Json = Record<string, unknown>;

export const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
export const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const objs = (v: unknown): Json[] => arr(v).filter(isObj);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v : undefined);
export const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
export const obj = (v: unknown): Json | undefined => (isObj(v) ? v : undefined);
export const strs = (v: unknown): string[] => arr(v).map(str).filter((s): s is string => s !== undefined);
