# Verified specifications

Checked on 2026-12-06 against the published IG pages and, where possible, the published npm packages
(`https://fhir.ch/ig/ch-emr/package.tgz`, `https://hl7.org/fhir/uv/ips/package.tgz`). Nothing here comes from memory
unless it is marked *not verified*. Simplifier.net and packages.fhir.org were not consulted; the `fhir.ch` and `hl7.org`
publication servers are the canonical sources for these guides.

## The artifacts and their names

"CH IPS", "CH EMR" and "eNotfallpass" are **two guides, not three**. "eNotfallpass" is the German product name of the CH EMR.

| Guide | Version (status) | Canonical | What it is |
|---|---|---|---|
| **CH EMR (R4)**, the Swiss electronic emergency record, German *Elektronischer Notfallpass* | 1.0.0-ballot (STU 1 Ballot 1, build of 2026-06-12) | `http://fhir.ch/ig/ch-emr` | Emergency data set, derived from CH IPS. Ballot runs 2026-08-04 to end of 2026. |
| **CH IPS (R4)**, Swiss International Patient Summary | 2.0.0 (STU 2, trial use, active as of 2025-12-16) | `http://fhir.ch/ig/ch-ips` | Swiss profiles on the HL7 IPS. Adds a `ch-ips-document-epr` variant for the EPR. |
| CH Core (R4) | 7.0.0-ballot | `http://fhir.ch/ig/ch-core` | Swiss base profiles (patient, practitioner, identifiers such as AHV, GLN, EPR-SPID). |
| HL7 IPS (`hl7.fhir.uv.ips`) | 2.0.0 required by CH EMR and CH IPS, 2.0.1 is the current package | `http://hl7.org/fhir/uv/ips` | International base, EN 17269 / ISO 27269. |

**Is the emergency data set a separate profile set?** Yes. CH EMR defines its own profiles (`ch-emr-bundle`, `ch-emr-composition`,
`ch-emr-relatedperson`, `ch-emr-medicationstatement`, `ch-emr-device`, `ch-emr-deviceusestatement`, `ch-emr-documentreference`,
`ch-emr-documentreference-advance-directive`, `ch-emr-flag-risk-to-healthcare-personnel`, `ch-emr-observation-resuscitation-status`,
`ch-emr-observation-cognitive-disability`, `ch-emr-observation-physical-disability`, `ch-emr-bodystructure`), and inherits Patient, Medication,
AllergyIntolerance, Condition and Immunization from CH IPS. A CH EMR document is therefore also an IPS-shaped document.

Dependencies declared in the CH EMR package: `hl7.fhir.r4.core 4.0.1`, `ch.fhir.ig.ch-core 7.0.0-ballot`, `ch.fhir.ig.ch-term 3.4.x`,
`ch.fhir.ig.ch-ips 2.0.0`, `ch.fhir.ig.ch-emed 6.0.0`, `hl7.fhir.uv.ips 2.0.0`, `hl7.terminology.r4 7.1.0`, `hl7.fhir.uv.extensions.r4 5.2.0`.

The viewer pins its reading of the structure to **CH EMR 1.0.0-ballot** and **CH IPS 2.0.0**. A ballot can still change.

## Composition sections (LOINC) the viewer understands

From `StructureDefinition-ch-emr-composition` (snapshot) and the IPS `Composition-uv-ips`. `Req.` is the cardinality in CH EMR.

| LOINC | Section | Req. | Viewer key |
|---|---|---|---|
| 56864-2 | Emergency contacts (`ch-emr-relatedperson`) | 1..1 | `emergencyContacts` |
| 85847-2 | Care team (Practitioner, PractitionerRole) | 0..1 | `careTeam` |
| 100822-6 | Resuscitation status (`ch-emr-observation-resuscitation-status`) | 0..1 | `resuscitation` |
| 10160-0 | Medication (`ch-emr-medicationstatement`; IPS also allows MedicationRequest) | 1..1 | `medications` |
| 11369-6 | Immunizations | 0..1 | `immunizations` |
| 48765-2 | Allergies and intolerances | 1..1 | `allergies` |
| 46467-7 | Risks to healthcare personnel (Flag) | 0..1 | `riskFactors` |
| 11450-4 | Problems | 1..1 | `problems` |
| 11348-0 | History of past illness | 0..1 | `pastProblems` |
| 47519-4 | History of procedures | 0..1 | `procedures` |
| 42348-3 | Advance directives | 0..* entries | `advanceDirectives` |
| 55108-5 | Other documents | 0..1 | `otherDocuments` |
| 46264-8 | Medical devices / implants (`ch-emr-deviceusestatement`) | 0..1 | `devices` |
| 10162-6 | Pregnancy | 0..1 | `pregnancy` |
| 66610-7 | Cognitive disability | 0..1 | `cognitiveDisability` |
| 96386-8 | Physical disability | 0..1 | `physicalDisability` |
| 47420-5 | Functional status (IPS) | 0..1 | `functionalStatus` |
| 104605-1 | Alerts (IPS Flag) | 0..1 | `alerts` |

Present in IPS but **not displayed**: results 30954-2, vital signs 8716-3, plan of care 18776-5, social history 29762-2, patient story 81338-6.
They are listed by title and count under "Other sections in this document", never dropped silently.

The spec's list of 20 resource types was reduced to what these guides use. `Device` is only read through `DeviceUseStatement`
(or alone when the data has no DeviceUseStatement). Not used by the guides, so not read: `MedicationAdministration`,
`MedicationDispense`, `CarePlan`, `Encounter`.

## How the guides say "nothing" (the core correctness rule)

1. `Composition.section.emptyReason` (value set `list-empty-reason`). The CH EMR examples use `nilknown` ("nothing known"),
   `unavailable` and `notasked`; `withheld` is also defined.
2. A coded "no known ..." entry. The IPS 2.0.1 value sets root at SNOMED CT `716186003` (allergies) and `160245001` (problems), so those
   concepts are treated as "none known". Children `409137002`, `429625007`, `428607008` ("no known drug / food / environmental allergy")
   are recognised too: *not verified against the packages*.
3. `data-absent-reason` on a code. `not-applicable` and `asked-declined-none` are read as "none", everything else as "unknown". Judgment call, documented, tested.
4. Legacy IPS 1.x codes (`http://hl7.org/fhir/uv/ips/CodeSystem/absent-unknown-uv-ips`: `no-known-*` = none, `no-*-info` = unknown). This code system is
   **not in the IPS 2.0.1 package**; accepted for tolerance only.

Rendering: *explicit "none known"* (solid tinted box) is distinct from *unknown / not asked / withheld* (dashed outline), from *section present but
empty without a reason*, and from *section missing from the document* ("Not documented"). None of these is ever shown as a negative finding.

## Not verified / limits

- CH EMR is a ballot; section cardinalities may change.
- SNOMED concept meanings come from the data (display or translation), never from a table in the viewer. The viewer does not decide that a value means "resuscitation" or "no resuscitation".
- Swiss terminology (`ch-term`) is not loaded. Labels come from the document.
- Narrative XHTML (`text.div`) is deliberately not rendered, so an uploaded file can never inject markup.
- CH EMED dosage extensions (`ch-emed-dosage`, `ch-emed-dosage-split`) are not interpreted; standard `Dosage` fields and `dosage.text` are shown.
