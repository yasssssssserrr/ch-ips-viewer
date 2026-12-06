import type { ParseIssue } from "./model";
import { arr, isObj, objs, str, type Json } from "./read";

export type ParseResult =
  | { ok: true; bundle: Json; entryCount: number }
  | { ok: false; error: "invalidJson" | "notAnObject" | "notABundle" | "noEntries" };

/** Structural check only. Profile conformance is deliberately not validated. */
export function parseBundleText(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "invalidJson" };
  }
  if (!isObj(data)) return { ok: false, error: "notAnObject" };
  if (data.resourceType !== "Bundle") return { ok: false, error: "notABundle" };
  const entries = arr(data.entry);
  if (entries.length === 0) return { ok: false, error: "noEntries" };
  return { ok: true, bundle: data, entryCount: entries.length };
}

export interface IndexedResource {
  resource: Json;
  fullUrl?: string;
}

/** Entries of a Bundle, addressable by fullUrl and by `Type/id`, whatever their order. */
export class BundleIndex {
  readonly resources: IndexedResource[] = [];
  private byFullUrl = new Map<string, IndexedResource>();
  private byTypeId = new Map<string, IndexedResource>();
  readonly issues: ParseIssue[] = [];

  constructor(bundle: Json) {
    let skipped = 0;
    for (const entry of objs(bundle.entry)) {
      const resource = entry.resource;
      if (!isObj(resource) || !str(resource.resourceType)) {
        skipped += 1;
        continue;
      }
      const item: IndexedResource = { resource, fullUrl: str(entry.fullUrl) };
      this.resources.push(item);
      if (item.fullUrl) this.byFullUrl.set(item.fullUrl, item);
      const id = str(resource.id);
      if (id) this.byTypeId.set(`${resource.resourceType}/${id}`, item);
    }
    if (skipped > 0) this.issues.push({ level: "warning", code: "entrySkipped", params: { count: skipped } });
  }

  ofType(type: string): IndexedResource[] {
    return this.resources.filter((r) => r.resource.resourceType === type);
  }

  /**
   * Resolves a Reference by absolute fullUrl first, then relative to the referencing entry's base URL,
   * then by plain `Type/id` (also with a version suffix), and finally against `contained` resources.
   */
  resolve(reference: unknown, from?: IndexedResource): IndexedResource | undefined {
    const ref = isObj(reference) ? str(reference.reference) : undefined;
    if (!ref) return undefined;
    if (ref.startsWith("#") && from) {
      const contained = objs(from.resource.contained).find((c) => c.id === ref.slice(1));
      return contained ? { resource: contained, fullUrl: undefined } : undefined;
    }
    const direct = this.byFullUrl.get(ref);
    if (direct) return direct;
    const relative = ref.replace(/\/_history\/[^/]+$/, "");
    const base = from?.fullUrl?.match(/^(.*)\/[A-Za-z]+\/[^/]+$/)?.[1];
    if (base && !/^[a-z]+:/i.test(relative)) {
      const viaBase = this.byFullUrl.get(`${base}/${relative}`);
      if (viaBase) return viaBase;
    }
    const tail = relative.match(/([A-Za-z]+\/[A-Za-z0-9\-.]{1,64})$/)?.[1];
    return tail ? this.byTypeId.get(tail) : undefined;
  }
}
