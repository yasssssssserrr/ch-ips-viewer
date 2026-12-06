# Architecture

The viewer is a static single-page app. Four layers stay independent of each other, so the FHIR parsing can be tested without a browser and the SMART code can be swapped without touching the screens.

```mermaid
flowchart LR
  subgraph Sources
    F[Uploaded or dropped Bundle]
    E[Synthetic examples]
    S[SMART server]
  end
  subgraph Integration["FHIR integration (src/fhir)"]
    P[parseBundleText] --> I[BundleIndex: fullUrl, relative refs, contained]
    I --> N[normalize*: per-resource try/catch]
    N --> M[summarize: Composition mode or resource mode]
  end
  subgraph Presentation["Presentation (src/components, src/pages)"]
    V[ViewerProvider] --> UI[Overview, sections, absence notes]
  end
  L[Localisation: i18next + concept designations] --> UI
  F --> P
  E --> P
  S -->|SMART layer fetches 12 resource types| P
  M --> V
```

## Layers

| Layer | Folder | Knows about |
|---|---|---|
| FHIR integration | `src/fhir` | Bundles, resources, section LOINC codes. No React, no network. |
| SMART | `src/smart` | Discovery, launch, token, fetch. Returns a plain collection Bundle. |
| Localisation | `src/i18n`, `src/fhir/concept.ts` | UI strings (de/fr/it/en) and the language choice for coded concepts. |
| Presentation | `src/components`, `src/pages`, `src/state` | Only the `Summary` model produced by the integration layer. |

## Data flow

1. A source delivers text or a Bundle. `parseBundleText` rejects non-JSON, non-objects, non-Bundles and empty Bundles with a typed error that the UI shows.
2. `BundleIndex` resolves references by `fullUrl`, relative to the entry's base URL, as `Type/id` (with `_history` removed) and as `#contained`. Entry order does not matter. An unresolved reference becomes a visible `unresolved` note instead of an exception.
3. Each resource is normalised inside its own try/catch. A broken resource yields a `ParseIssue` (shown translated) and the rest still renders.
4. `summarize` builds one `SectionResult` per section. With a Composition the sections come from its LOINC codes. Without one (resource mode) resources are grouped by type; inactive, remission and resolved conditions go to past problems.

## Absence model

The core rule: missing is "not documented", never a negative finding. Every section has one status.

| Status | Meaning | Look |
|---|---|---|
| `entries` | Data present | normal |
| `none-known` | Explicit assertion (`emptyReason` nilknown, or an absence concept such as "no known allergies") | solid tinted note |
| `unavailable`, `not-asked`, `withheld`, `other-reason` | Empty, with the stated reason | dashed note |
| `empty-no-reason` | Section present, no entries, no reason | dashed note |
| `unresolved`, `load-failed` | Reference did not resolve or the server request failed | dashed note |
| `not-documented` | Section absent from the data | dashed note (core sections) or hidden (optional ones) |

`data-absent-reason` `not-applicable` and `asked-declined-none` count as none; any other value counts as unknown. Tests in `src/fhir/summary.test.ts` cover each branch.

## SMART on FHIR

```mermaid
sequenceDiagram
  participant EHR as EHR / launcher
  participant L as launch.html
  participant A as Authorization server
  participant App as index.html
  participant FHIR as FHIR server
  EHR->>L: ?iss=…&launch=…
  L->>FHIR: .well-known/smart-configuration (fallback: CapabilityStatement)
  L->>A: authorize (PKCE required, public client)
  A->>App: redirect ?code=…
  App->>A: token request
  App->>FHIR: Patient, AllergyIntolerance, … (paged)
  App->>App: assemble collection Bundle, mark failed types, summarize
```

Standalone launch uses the same path with the values from the Server page. An open server (no auth) can be used with a patient id for sandboxes. Token expiry is read from the client state and shown on the Server page. Logout removes the SMART session keys.

## Decisions

- **Structural parse only, validation by delegation.** The viewer does not validate profiles; the UI and README say so. `src/validation/client.ts` can send the loaded Bundle to a separately run validator, but only after the user enters its URL and clicks Validate. The report is shown as received and never changes the summary.
- **No narrative rendering.** `text.div` XHTML is never inserted into the page, which removes a whole XSS class. Attachment URLs are limited to http(s).
- **No inference.** Nothing is computed, translated or completed. Clinical terms come from `designation`/translation extensions in the data, otherwise the original text; codes are always shown.
- **HashRouter.** The app is served from a static host and from `redirect_uri` paths without server-side routing.
- **Two entry points.** `launch.html` and `index.html`, as SMART expects, built by one Vite config.
- **Neutral visual language.** Red is reserved for critical allergies. No Swiss cross or federal emblems.
