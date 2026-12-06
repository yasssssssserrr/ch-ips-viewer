export interface SmartConfig {
  /** FHIR base URL (the SMART `iss`). */
  baseUrl: string;
  clientId: string;
  scope: string;
  /** Relative to launch.html, absolute URLs also work. */
  redirectUri: string;
}

/**
 * Read-only scopes for the sections the viewer renders. SMART v2 syntax (`.rs` = read + search).
 * Narrow it in the connect form if the server rejects a resource type.
 */
export const DEFAULT_SCOPE = [
  "launch/patient", "openid", "fhirUser",
  ...["Patient", "AllergyIntolerance", "Condition", "MedicationRequest", "MedicationStatement", "Medication",
    "Immunization", "Procedure", "Device", "DeviceUseStatement", "DocumentReference", "RelatedPerson", "Flag", "Observation"]
    .map((r) => `patient/${r}.rs`),
].join(" ");

export const DEFAULT_CONFIG: SmartConfig = {
  baseUrl: import.meta.env.VITE_FHIR_BASE_URL ?? "https://launch.smarthealthit.org/v/r4/fhir",
  clientId: import.meta.env.VITE_CLIENT_ID ?? "ch-ips-viewer",
  scope: import.meta.env.VITE_SCOPE ?? DEFAULT_SCOPE,
  redirectUri: import.meta.env.VITE_REDIRECT_URI ?? "index.html",
};

const KEY = "ch-ips-viewer.smart-config";

export function loadConfig(storage: Pick<Storage, "getItem"> = localStorage): SmartConfig {
  try {
    const stored: unknown = JSON.parse(storage.getItem(KEY) ?? "null");
    if (typeof stored === "object" && stored !== null) {
      const s = stored as Record<string, unknown>;
      const pick = (k: keyof SmartConfig) => (typeof s[k] === "string" && s[k] !== "" ? (s[k] as string) : DEFAULT_CONFIG[k]);
      return { baseUrl: pick("baseUrl"), clientId: pick("clientId"), scope: pick("scope"), redirectUri: pick("redirectUri") };
    }
  } catch {
    // corrupt storage falls back to the defaults
  }
  return DEFAULT_CONFIG;
}

export function saveConfig(config: SmartConfig, storage: Pick<Storage, "setItem"> = localStorage): void {
  storage.setItem(KEY, JSON.stringify(config));
}

/** Error keys (under `connect.errors.`) for a config that cannot be used. Empty means valid. */
export function validateConfig(c: SmartConfig): string[] {
  const errors: string[] = [];
  try {
    const u = new URL(c.baseUrl);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
    if (u.protocol !== "https:" && !(u.protocol === "http:" && local)) errors.push("baseUrlHttps");
  } catch {
    errors.push("baseUrlInvalid");
  }
  if (!c.clientId.trim()) errors.push("clientIdMissing");
  if (!c.scope.trim()) errors.push("scopeMissing");
  if (!c.redirectUri.trim()) errors.push("redirectMissing");
  return errors;
}
