import FHIR from "fhirclient/browser";
import type { Json } from "@/fhir/read";
import { isObj } from "@/fhir/read";

type Client = Awaited<ReturnType<typeof FHIR.oauth2.ready>>;

/** Resource types searched by `patient=`. Matches the scopes in config.ts. */
export const PATIENT_COMPARTMENT_TYPES = [
  "AllergyIntolerance", "Condition", "MedicationRequest", "MedicationStatement", "Immunization", "Procedure",
  "Device", "DeviceUseStatement", "DocumentReference", "RelatedPerson", "Flag", "Observation",
] as const;

const PAGE_SIZE = 100;
const MAX_PAGES = 3;
// Observations are the biggest resource type on real servers; only the ones the viewer renders are requested.
const SEARCH_PARAMS: Partial<Record<(typeof PATIENT_COMPARTMENT_TYPES)[number], string>> = {
  Observation: "code=http://snomed.info/sct|304251008",
};

export interface Connection {
  client: Client;
  baseUrl: string;
  patientId: string;
  /** Epoch milliseconds, when the server told us. */
  expiresAt?: number;
  authorized: boolean;
}

export function describeClient(client: Client): Connection | undefined {
  const patientId = client.patient.id ?? undefined;
  if (!patientId) return undefined;
  const expiresAtSeconds = client.state.expiresAt;
  return {
    client,
    baseUrl: client.state.serverUrl,
    patientId,
    expiresAt: typeof expiresAtSeconds === "number" ? expiresAtSeconds * 1000 : undefined,
    authorized: !!client.state.tokenResponse?.access_token,
  };
}

/** Completes the redirect back from the authorisation server, or resumes a stored session. */
export async function restoreConnection(): Promise<Connection | undefined> {
  try {
    return describeClient(await FHIR.oauth2.ready());
  } catch {
    return undefined; // no session in progress
  }
}

export const isExpired = (c: Pick<Connection, "expiresAt">, now = Date.now()) => c.expiresAt !== undefined && c.expiresAt <= now;

/** Forgets the session in this browser. The token is not revoked, SMART has no standard revocation endpoint. */
export function logout(): void {
  const pointer = sessionStorage.getItem("SMART_KEY");
  if (pointer) {
    try {
      sessionStorage.removeItem(JSON.parse(pointer) as string);
    } catch {
      // a malformed pointer is dropped below
    }
  }
  sessionStorage.removeItem("SMART_KEY");
}

/** Reads the patient and the compartment resources into one collection Bundle, ready for `summarize`. */
export async function fetchPatientBundle(conn: Connection): Promise<{ bundle: Json; failedTypes: string[] }> {
  const { client, patientId } = conn;
  const entries: { resource: Json }[] = [];
  const failedTypes: string[] = [];
  const patient: unknown = await client.request(`Patient/${encodeURIComponent(patientId)}`);
  if (isObj(patient)) entries.push({ resource: patient });
  const results = await Promise.allSettled(
    PATIENT_COMPARTMENT_TYPES.map(async (type) => {
      const extra = SEARCH_PARAMS[type];
      const url = `${type}?patient=${encodeURIComponent(patientId)}&_count=${PAGE_SIZE}${extra ? `&${extra}` : ""}`;
      const pages: unknown = await client.request(url, { pageLimit: MAX_PAGES, flat: true });
      return arrayOfResources(pages);
    }),
  );
  results.forEach((r, i) => {
    if (r.status === "fulfilled") entries.push(...r.value.map((resource) => ({ resource })));
    else failedTypes.push(PATIENT_COMPARTMENT_TYPES[i] ?? "?");
  });
  return { bundle: { resourceType: "Bundle", type: "collection", entry: entries }, failedTypes };
}

function arrayOfResources(v: unknown): Json[] {
  return (Array.isArray(v) ? v : []).filter((r): r is Json => isObj(r) && r.resourceType !== "OperationOutcome");
}
