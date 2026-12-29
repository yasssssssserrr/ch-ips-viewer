# Swiss Patient Summary Viewer

A SMART on FHIR web app that shows a Swiss emergency patient summary (CH EMR "Elektronischer Notfallpass", derived from CH IPS) from FHIR R4 data. It reads a Bundle you upload or a FHIR server you connect to, and displays what is in the data, in German, French, Italian or English.

**[Live demo](https://yasssssssserrr.github.io/ch-ips-viewer/)** with synthetic examples. Do not load real patient data.

| German, full record | French, explicit absence | Phone width (Italian) |
|---|---|---|
| ![German desktop view](docs/screenshots/desktop-de.png) | ![French view with absent data](docs/screenshots/desktop-fr-absent.png) | ![Italian phone view](docs/screenshots/mobile-it.png) |

## What it does

- Emergency overview first: critical allergies, current medication, diagnoses, `tel:` emergency contacts, resuscitation status, risks.
- Sections from the Composition (allergies, problems, medication, contacts, care team, resuscitation, risks, devices, immunizations, past problems, procedures, advance directives, other documents, pregnancy, disabilities, functional status, alerts).
- **Missing is not a negative finding.** A section the data does not contain reads "not documented". An explicit statement such as "no known allergies" (`emptyReason` nilknown, an absence concept, `data-absent-reason`) is shown as that statement, with a different look. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#absence-model).
- Bundles may list entries in any order and use `fullUrl` or relative references. Broken references and resources are reported, never a crash. Bundles without a Composition are grouped by resource type.
- Coded concepts use the translation in the data for the selected language, otherwise the original text. Codes are always shown. Nothing is machine-translated.
- Sources: upload or drag and drop, six synthetic examples (including absent data, unknown references, out-of-order entries, no Composition, non-FHIR JSON), or a SMART server. The header always shows which source is active; demo data is clearly marked.

## Quick start

```powershell
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest
npm run build
npm run test:e2e   # Playwright (first: npx playwright install chromium)
```

## Connecting to a SMART server

Open the **Server** page, set base URL, client id, redirect URI and scopes, and start a standalone launch. The app is a public client with PKCE (`pkceMode: "required"`) and also handles EHR launch through `launch.html`.

Tested against the public SMART sandbox with synthetic data only:

- Open server: base URL `https://r4.smarthealthit.org`, plus a patient id from that server.
- EHR launch: `https://launch.smarthealthit.org/` with launch type "Provider EHR Launch", launch URL `<your origin>/launch.html`, and a patient and provider preselected in the launcher, so no login is needed.

Never point this app at real patient data.

## GP referrals (CH eTOC)

The **Referrals** page is a small demo of a referral from a GP to a specialist:

- The GP fills in a form, and the app builds a CH eTOC 3.0.1 document Bundle from it.
- The Bundle is sent to a [fhir-isik-mii-validator](https://github.com/yasssssssserrr/fhir-isik-mii-validator) instance. Only a Bundle it reports as valid can be sent on. The "failing demo" preset leaves out the Placer Order ID to show a rejection (that one omission raises several errors).
- "Sending" puts the referral in a specialist work queue in this browser's local storage. Nothing is transmitted to a recipient. The specialist can read the summary, accept and schedule.

By default the page uses the [hosted validator demo](https://yptqctlpf66hmcpweakkzmdz2e0zrxqy.lambda-url.eu-north-1.on.aws/). It is public, so enter synthetic data only; the form is sent there when you click Validate. The first check after a quiet period takes about a minute. It accepts calls from the live demo, not from a copy running elsewhere.

For a local copy of this app, run your own validator and enter its URL:

```powershell
$env:VALIDATOR_CORS_ALLOWED_ORIGINS = "http://localhost:5173"
./mvnw spring-boot:run
```

The referral form and queue follow the selected language. The validator's messages and the demo values in the form are not translated.

## Scope and limits

- **Structural parse, not profile validation.** The viewer reads the FHIR structure and shows what is there. It does not check the data against CH EMR, CH IPS or any other profile. Profile validation is optional and external: enter the URL of a [fhir-isik-mii-validator](https://github.com/yasssssssserrr/fhir-isik-mii-validator) instance under the summary and click Validate. Only then is the Bundle sent to that URL (`POST /api/validate`) and the validator's report shown, untranslated, next to the view. The validator needs its CH IPS / CH EMR profile set (CH IPS 2.0.0, CH EMR 1.0.0-ballot) and must allow this page's origin through `VALIDATOR_CORS_ALLOWED_ORIGINS`. Checked end to end against a local validator. The German and French examples pass it with no errors (warnings remain). The Italian example and the one without a Composition are broken on purpose and fail.
- **No Swiss EPR connectivity.** Connecting to the electronic patient record (EPDG, IHE profiles) is out of scope. Only FHIR R4 and SMART are supported.
- **Synthetic data only.** The examples are hand-written. CI does not validate them against the profiles.
- **Translations need review.** The French, Italian and German interface strings were drafted by machine and need review by native speakers before any real use.
- Guide names and versions are pinned in [docs/IMPLEMENTATION-GUIDES.md](docs/IMPLEMENTATION-GUIDES.md).

## Stack

React 19, TypeScript, Vite, Tailwind, Lucide, React Router, i18next, fhirclient, Vitest, Playwright. Architecture and decisions: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Visual design: [DESIGN.md](DESIGN.md).

## License

MIT, Yasser Ibourk.
