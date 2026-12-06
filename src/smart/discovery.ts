import { obj, objs, str, strs, type Json } from "@/fhir/read";

export interface Discovery {
  /** From `.well-known/smart-configuration`. */
  smart?: {
    authorizationEndpoint?: string;
    tokenEndpoint?: string;
    pkceS256: boolean;
    scopesSupported: string[];
    capabilities: string[];
  };
  /** From the CapabilityStatement at `/metadata`. */
  capability?: { fhirVersion?: string; software?: string; oauthUris: boolean; resourceTypes: string[] };
  /** Keys under `connect.discovery.` for each request that failed. */
  failures: ("smartConfiguration" | "metadata")[];
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

async function getJson(fetcher: Fetcher, url: string): Promise<Json | undefined> {
  try {
    const res = await fetcher(url, { headers: { accept: "application/json, application/fhir+json" } });
    if (!res.ok) return undefined;
    const data: unknown = await res.json();
    return obj(data);
  } catch {
    return undefined;
  }
}

const OAUTH_URIS = "http://fhir-registry.smarthealthit.org/StructureDefinition/oauth-uris";

/** Reads discovery documents only. Nothing here is a conformance check of the server. */
export async function discover(baseUrl: string, fetcher: Fetcher = (u, i) => fetch(u, i)): Promise<Discovery> {
  const base = baseUrl.replace(/\/+$/, "");
  const [wellKnown, metadata] = await Promise.all([
    getJson(fetcher, `${base}/.well-known/smart-configuration`),
    getJson(fetcher, `${base}/metadata`),
  ]);
  const failures: Discovery["failures"] = [];
  const out: Discovery = { failures };
  if (wellKnown) {
    out.smart = {
      authorizationEndpoint: str(wellKnown.authorization_endpoint),
      tokenEndpoint: str(wellKnown.token_endpoint),
      pkceS256: strs(wellKnown.code_challenge_methods_supported).includes("S256"),
      scopesSupported: strs(wellKnown.scopes_supported),
      capabilities: strs(wellKnown.capabilities),
    };
  } else failures.push("smartConfiguration");
  if (metadata && metadata.resourceType === "CapabilityStatement") {
    const rest = objs(metadata.rest)[0];
    const security = obj(rest?.security);
    const software = obj(metadata.software);
    out.capability = {
      fhirVersion: str(metadata.fhirVersion),
      software: [str(software?.name), str(software?.version)].filter(Boolean).join(" ") || undefined,
      oauthUris: objs(security?.extension).some((e) => e.url === OAUTH_URIS),
      resourceTypes: objs(rest?.resource).flatMap((r) => (str(r.type) ? [str(r.type) as string] : [])),
    };
  } else failures.push("metadata");
  return out;
}
