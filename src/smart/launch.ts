import FHIR from "fhirclient/browser";
import { loadConfig } from "./config";

// Entry point of launch.html. Handles the three ways of starting:
//   ?iss=…&launch=…        EHR launch (the EHR supplies both)
//   ?iss=…&patientId=…     open FHIR server, no authorisation (demo servers only)
//   (no parameters)        standalone launch against the configured server
const params = new URLSearchParams(window.location.search);
const config = loadConfig();
const iss = params.get("iss") ?? undefined;
const launch = params.get("launch") ?? undefined;
const patientId = params.get("patientId") ?? undefined;

const base = {
  clientId: config.clientId,
  redirectUri: config.redirectUri,
  pkceMode: "required" as const, // public client: PKCE (S256), as SMART App Launch 2 requires
};

const options =
  iss && patientId
    ? { ...base, fhirServiceUrl: iss, patientId }
    : { ...base, iss: iss ?? config.baseUrl, scope: launch ? `launch ${config.scope.replace("launch/patient", "").trim()}` : config.scope };

FHIR.oauth2.authorize(options).catch((error: unknown) => {
  const status = document.getElementById("status");
  if (status) status.textContent = `SMART launch failed: ${error instanceof Error ? error.message : String(error)}`;
});
