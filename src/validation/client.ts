/**
 * Optional client for the sibling profile validator (fhir-isik-mii-validator, POST /api/validate).
 * Nothing is sent unless the user enters a URL and clicks "Validate"; the structural viewer never depends on it.
 */

const KEY = "ch-ips-viewer.validator-url";

export type Severity = "fatal" | "error" | "warning" | "information";

export interface ValidationIssue {
  severity: Severity;
  path?: string;
  line?: number;
  message: string;
  profile?: string;
  entry?: number;
}

export interface ValidationReport {
  valid: boolean;
  counts: Partial<Record<Severity, number>>;
  profiles: string[];
  issues: ValidationIssue[];
}

export type ValidationResult =
  | { ok: true; report: ValidationReport }
  | { ok: false; error: "invalidUrl" | "unreachable" | "rejected" | "badResponse"; detail?: string };

export const loadValidatorUrl = (): string => {
  try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; }
};

export const saveValidatorUrl = (url: string): void => {
  try { localStorage.setItem(KEY, url); } catch { /* storage unavailable: the URL just is not remembered */ }
};

/** Returns the endpoint for a base URL, or undefined when it is not an http(s) URL. */
export function validatorEndpoint(base: string): string | undefined {
  try {
    const u = new URL(base.trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") return undefined;
    return `${u.origin}${u.pathname.replace(/\/+$/, "")}/api/validate`;
  } catch {
    return undefined;
  }
}

const SEVERITIES: Severity[] = ["fatal", "error", "warning", "information"];
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function readReport(body: unknown): ValidationReport | undefined {
  if (!isRecord(body) || typeof body.valid !== "boolean" || !Array.isArray(body.issues)) return undefined;
  const issues: ValidationIssue[] = [];
  for (const raw of body.issues) {
    if (!isRecord(raw) || typeof raw.message !== "string") continue;
    issues.push({
      severity: SEVERITIES.find((s) => s === raw.severity) ?? "information",
      message: raw.message,
      path: typeof raw.path === "string" ? raw.path : undefined,
      line: typeof raw.line === "number" ? raw.line : undefined,
      profile: typeof raw.profile === "string" ? raw.profile : undefined,
      entry: typeof raw.entry === "number" ? raw.entry : undefined,
    });
  }
  const counts: ValidationReport["counts"] = {};
  if (isRecord(body.counts)) for (const s of SEVERITIES) if (typeof body.counts[s] === "number") counts[s] = body.counts[s];
  const profiles = Array.isArray(body.profiles) ? body.profiles.filter((p): p is string => typeof p === "string") : [];
  return { valid: body.valid, counts, profiles, issues };
}

export async function validateBundle(
  baseUrl: string,
  bundle: unknown,
  fetcher: typeof fetch = fetch,
): Promise<ValidationResult> {
  const endpoint = validatorEndpoint(baseUrl);
  if (!endpoint) return { ok: false, error: "invalidUrl" };
  let res: Response;
  try {
    res = await fetcher(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(bundle) });
  } catch (e) {
    return { ok: false, error: "unreachable", detail: e instanceof Error ? e.message : String(e) };
  }
  let body: unknown;
  try { body = await res.json(); } catch { return { ok: false, error: "badResponse" }; }
  if (!res.ok) return { ok: false, error: "rejected", detail: isRecord(body) && typeof body.message === "string" ? body.message : `HTTP ${res.status}` };
  const report = readReport(body);
  return report ? { ok: true, report } : { ok: false, error: "badResponse" };
}
