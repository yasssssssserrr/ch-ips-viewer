// Writes the synthetic example bundles to public/examples. Every person, phone number and address is invented.
// The bundles are hand-structured after the CH EMR / IPS Composition layout and are NOT validated against the profiles.
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = new URL("../public/examples/", import.meta.url);
mkdirSync(new URL("edge/", OUT), { recursive: true });

const SCT = "http://snomed.info/sct";
const LOINC = "http://loinc.org";
const ATC = "http://www.whocc.no/atc";
const TRANSLATION = "http://hl7.org/fhir/StructureDefinition/translation";
const LIST_EMPTY = "http://terminology.hl7.org/CodeSystem/list-empty-reason";

const ext = (tr) => ({ extension: Object.entries(tr).map(([lang, content]) => ({ url: TRANSLATION, extension: [{ url: "lang", valueCode: lang }, { url: "content", valueString: content }] })) });
const cc = (text, codings = [], tr) => ({ text, ...(codings.length ? { coding: codings.map(([system, code, display]) => ({ system, code, ...(display ? { display } : {}) })) } : {}), ...(tr ? { _text: ext(tr) } : {}) });
const name = (family, ...given) => [{ use: "official", family, given }];
const phone = (value) => [{ system: "phone", value, use: "mobile" }];

function bundle(title, lang, build) {
  const entries = [];
  let n = 0;
  const add = (resource, style = "urn") => {
    n += 1;
    const id = resource.id ?? `${resource.resourceType.toLowerCase()}-${n}`;
    resource.id = id;
    const fullUrl = style === "urn" ? `urn:uuid:00000000-0000-4000-8000-${String(n).padStart(12, "0")}` : `https://example.org/fhir/${resource.resourceType}/${id}`;
    entries.push({ fullUrl, resource });
    return { reference: style === "urn" ? fullUrl : `${resource.resourceType}/${id}` };
  };
  const body = build(add);
  const sections = body.sections.map(({ title: t, loinc, refs = [], emptyReason }) => ({
    title: t,
    code: { coding: [{ system: LOINC, code: loinc }] },
    ...(refs.length ? { entry: refs } : { text: { status: "generated", div: `<div xmlns="http://www.w3.org/1999/xhtml">${t}</div>` } }),
    ...(emptyReason ? { emptyReason: { coding: [{ system: LIST_EMPTY, code: emptyReason }] } } : {}),
  }));
  const composition = { resourceType: "Composition", id: "composition", status: "final", language: lang, type: { coding: [{ system: LOINC, code: "60591-5" }] }, subject: body.patient, date: "2026-03-14T09:30:00+01:00", ...(body.author?.length ? { author: body.author } : {}), title, section: sections };
  const compositionEntry = { fullUrl: "urn:uuid:00000000-0000-4000-8000-00000000c0de", resource: composition };
  const order = body.order ?? ((e) => [compositionEntry, ...e]);
  return { resourceType: "Bundle", type: "document", timestamp: "2026-03-14T09:30:00+01:00", identifier: { system: "urn:ietf:rfc:3986", value: "urn:uuid:00000000-0000-4000-8000-0000000000aa" }, entry: order(entries, compositionEntry) };
}

const write = (path, data) => writeFileSync(new URL(path, OUT), `${typeof data === "string" ? data : JSON.stringify(data, null, 2)}\n`);

// 1. German, full emergency record with translated concept texts -------------------------------------------------
write("hanna-beispiel-de.json", bundle("Elektronischer Notfallpass – Hanna Beispiel", "de-CH", (add) => {
  const patient = add({ resourceType: "Patient", id: "p1", identifier: [{ system: "urn:oid:2.16.756.5.30.1.123.100.1.1.1", value: "756.0000.0000.01" }], name: name("Beispiel", "Hanna"), gender: "female", birthDate: "1958-04-12", address: [{ line: ["Musterweg 12"], city: "Zürich", postalCode: "8000", country: "CH" }], communication: [{ language: cc("Deutsch", [["urn:ietf:bcp:47", "de"]]), preferred: true }] });
  const hausarzt = add({ resourceType: "Practitioner", id: "gp", name: name("Muster", "Peter") });
  const role = add({ resourceType: "PractitionerRole", id: "gp-role", practitioner: hausarzt, code: [cc("Hausarzt", [], { fr: "Médecin de famille", it: "Medico di famiglia", en: "General practitioner" })], telecom: phone("+41 44 555 01 00") });
  const ehemann = add({ resourceType: "RelatedPerson", id: "rp1", patient, relationship: [cc("Ehemann", [["http://terminology.hl7.org/CodeSystem/v3-RoleCode", "HUSB", "husband"]], { fr: "Époux", it: "Marito", en: "Husband" })], name: name("Beispiel", "Karl"), telecom: phone("+41 79 555 01 01") });
  const tochter = add({ resourceType: "RelatedPerson", id: "rp2", patient, relationship: [cc("Tochter", [["http://terminology.hl7.org/CodeSystem/v3-RoleCode", "DAU", "daughter"]], { fr: "Fille", it: "Figlia", en: "Daughter" })], name: name("Beispiel", "Lea"), telecom: phone("+41 78 555 02 02") });
  const penicillin = add({ resourceType: "AllergyIntolerance", id: "al1", clinicalStatus: cc("aktiv", [["http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical", "active"]]), verificationStatus: cc("bestätigt", [["http://terminology.hl7.org/CodeSystem/allergyintolerance-verification", "confirmed"]]), type: "allergy", category: ["medication"], criticality: "high", code: cc("Penicillin-Allergie", [[SCT, "91936005", "Allergy to penicillin"]], { fr: "Allergie à la pénicilline", it: "Allergia alla penicillina", en: "Penicillin allergy" }), patient, recordedDate: "2015-06-01", reaction: [{ manifestation: [cc("Anaphylaxie", [[SCT, "39579001", "Anaphylaxis"]], { fr: "Anaphylaxie", it: "Anafilassi", en: "Anaphylaxis" })], severity: "severe" }] });
  const nuesse = add({ resourceType: "AllergyIntolerance", id: "al2", clinicalStatus: cc("aktiv", [["http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical", "active"]]), type: "intolerance", category: ["food"], criticality: "low", code: cc("Erdnüsse", [[SCT, "256349002", "Peanut"]], { fr: "Cacahuètes", it: "Arachidi", en: "Peanuts" }), patient, reaction: [{ manifestation: [cc("Hautausschlag")], severity: "mild" }] });
  const dm = add({ resourceType: "Condition", id: "c1", clinicalStatus: cc("aktiv", [["http://terminology.hl7.org/CodeSystem/condition-clinical", "active"]]), code: cc("Diabetes mellitus Typ 2", [[SCT, "44054006", "Diabetes mellitus type 2"]], { fr: "Diabète de type 2", it: "Diabete mellito di tipo 2", en: "Type 2 diabetes mellitus" }), subject: patient, onsetDateTime: "2012-03-01" });
  const htn = add({ resourceType: "Condition", id: "c2", clinicalStatus: cc("aktiv", [["http://terminology.hl7.org/CodeSystem/condition-clinical", "active"]]), code: cc("Arterielle Hypertonie", [[SCT, "38341003", "Hypertensive disorder"]], { fr: "Hypertension artérielle", it: "Ipertensione arteriosa", en: "Arterial hypertension" }), subject: patient, onsetDateTime: "2009-01-01" });
  const vhf = add({ resourceType: "Condition", id: "c3", clinicalStatus: cc("aktiv", [["http://terminology.hl7.org/CodeSystem/condition-clinical", "active"]]), code: cc("Vorhofflimmern", [[SCT, "49436004", "Atrial fibrillation"]], { fr: "Fibrillation auriculaire", it: "Fibrillazione atriale", en: "Atrial fibrillation" }), subject: patient, onsetDateTime: "2019-11-01" });
  const stroke = add({ resourceType: "Condition", id: "c4", clinicalStatus: cc("remittiert", [["http://terminology.hl7.org/CodeSystem/condition-clinical", "remission"]]), code: cc("Hirnschlag", [[SCT, "230690007", "Cerebrovascular accident"]], { fr: "Accident vasculaire cérébral", it: "Ictus cerebrale", en: "Stroke" }), subject: patient, onsetDateTime: "2021-08-01" });
  const med = (id, text, atc, tr, strength) => add({ resourceType: "Medication", id, code: cc(text, [[ATC, atc]], tr), form: cc("Tablette", [], { fr: "Comprimé", it: "Compressa", en: "Tablet" }), ...(strength ? { ingredient: [{ itemCodeableConcept: cc(text), strength: { numerator: { value: strength, unit: "mg" }, denominator: { value: 1, unit: "Tablette" } } }] } : {}) });
  const stmt = (id, medRef, dosage, reason) => add({ resourceType: "MedicationStatement", id, status: "active", medicationReference: medRef, subject: patient, effectivePeriod: { start: "2020-01-01" }, ...(reason ? { reasonCode: [cc(reason.de, [], reason.tr)] } : {}), dosage });
  const dose = (n, unit = "Tablette") => ({ doseQuantity: { value: n, unit } });
  const mMet = med("m1", "Metformin 1000 mg", "A10BA02", { fr: "Metformine 1000 mg", it: "Metformina 1000 mg", en: "Metformin 1000 mg" }, 1000);
  const mAcen = med("m2", "Acenocoumarol 3 mg", "B01AA07", undefined, 3);
  const mRam = med("m3", "Ramipril 5 mg", "C09AA05", undefined, 5);
  const sMet = stmt("ms1", mMet, [{ sequence: 1, timing: { repeat: { when: ["MORN"] } }, route: cc("peroral", [], { fr: "par voie orale", it: "per via orale", en: "oral" }), doseAndRate: [dose(1)] }, { sequence: 2, timing: { repeat: { when: ["EVE"] } }, route: cc("peroral"), doseAndRate: [dose(1)] }], { de: "Diabetes", tr: { fr: "Diabète", it: "Diabete", en: "Diabetes" } });
  const sAcen = stmt("ms2", mAcen, [{ text: "Dosierung nach INR (Zielbereich 2.0–3.0), Kontrolle durch Hausarzt", timing: { repeat: { when: ["EVE"] } }, route: cc("peroral"), doseAndRate: [dose(1)], patientInstruction: "INR-Pass mitführen" }], { de: "Schlaganfallprophylaxe bei Vorhofflimmern" });
  const sRam = stmt("ms3", mRam, [{ timing: { repeat: { frequency: 1, period: 1, periodUnit: "d" } }, route: cc("peroral"), doseAndRate: [dose(1)] }]);
  const stopped = add({ resourceType: "MedicationStatement", id: "ms4", status: "stopped", medicationCodeableConcept: cc("Simvastatin 20 mg", [[ATC, "C10AA01"]]), subject: patient, effectivePeriod: { start: "2014-01-01", end: "2023-05-01" } });
  const vacc = (id, text, atc, disease, tr, date) => add({ resourceType: "Immunization", id, status: "completed", vaccineCode: cc(text, [[ATC, atc]], tr), patient, occurrenceDateTime: date, lotNumber: "LOT-" + id.toUpperCase(), protocolApplied: [{ targetDisease: [cc(disease.text, [[SCT, disease.code]], disease.tr)], doseNumberPositiveInt: 1 }] });
  const v1 = vacc("i1", "Tetanus-Impfung", "J07AM01", { text: "Tetanus", code: "76902006", tr: { fr: "Tétanos", it: "Tetano", en: "Tetanus" } }, { fr: "Vaccin antitétanique", it: "Vaccino antitetanico", en: "Tetanus vaccine" }, "2022-05-10");
  const v2 = vacc("i2", "Grippeimpfung", "J07BB02", { text: "Influenza", code: "6142004", tr: { fr: "Grippe", it: "Influenza", en: "Influenza" } }, { fr: "Vaccin contre la grippe", it: "Vaccino antinfluenzale", en: "Influenza vaccine" }, "2025-10-20");
  const proc = add({ resourceType: "Procedure", id: "pr1", status: "completed", code: cc("Appendektomie", [[SCT, "80146002", "Appendectomy"]], { fr: "Appendicectomie", it: "Appendicectomia", en: "Appendectomy" }), subject: patient, performedDateTime: "1989-07-01" });
  const dev = add({ resourceType: "Device", id: "d1", status: "active", type: cc("Herzschrittmacher", [[SCT, "14106009", "Cardiac pacemaker"]], { fr: "Stimulateur cardiaque", it: "Pacemaker", en: "Cardiac pacemaker" }), patient, safety: [cc("MR-bedingt sicher", [["http://fhir.ch/ig/ch-emr/CodeSystem/ch-emr-mri-safety-status-cs", "mr-conditional", "MR Conditional"]])] });
  const dus = add({ resourceType: "DeviceUseStatement", id: "dus1", status: "active", subject: patient, device: dev, timingDateTime: "2020-02-18", bodySite: cc("Herz", [[SCT, "80891009", "Heart structure"]], { fr: "Cœur", it: "Cuore", en: "Heart" }) });
  const resus = add({ resourceType: "Observation", id: "o1", status: "final", code: cc("Reanimationsstatus", [[SCT, "304251008", "Resuscitation"]]), subject: patient, effectiveDateTime: "2026-01-15", valueCodeableConcept: cc("Reanimation erwünscht", [[SCT, "304252001", "Resuscitate"]], { fr: "Réanimation souhaitée", it: "Rianimazione desiderata", en: "Resuscitation wanted" }) });
  const flag = add({ resourceType: "Flag", id: "f1", meta: { profile: ["http://fhir.ch/ig/ch-emr/StructureDefinition/ch-emr-flag-risk-to-healthcare-personnel"] }, status: "active", code: cc("Nadelstichrisiko: Insulin-Pen im Gepäck", [], { fr: "Risque de piqûre : stylo à insuline dans les bagages", it: "Rischio di puntura: penna per insulina nel bagaglio", en: "Needle-stick risk: insulin pen in luggage" }), subject: patient });
  const pv = add({ resourceType: "DocumentReference", id: "dr1", meta: { profile: ["http://fhir.ch/ig/ch-emr/StructureDefinition/ch-emr-documentreference-advance-directive"] }, status: "current", category: [cc("Patientenverfügung", [[SCT, "371538006", "Advance directive report"]])], type: cc("Patientenverfügung", [], { fr: "Directives anticipées", it: "Direttive anticipate", en: "Advance directive" }), subject: patient, date: "2024-01-10T00:00:00+01:00", description: "Patientenverfügung, Original beim Hausarzt hinterlegt", content: [{ attachment: { contentType: "application/pdf", url: "https://example.org/documents/patientenverfuegung.pdf" } }] });
  const ausweis = add({ resourceType: "DocumentReference", id: "dr2", status: "current", type: cc("Schrittmacherausweis", [], { fr: "Carte de porteur de stimulateur", it: "Tessera del pacemaker", en: "Pacemaker ID card" }), subject: patient, date: "2020-02-18T00:00:00+01:00", description: "Schrittmacherausweis", content: [{ attachment: { contentType: "application/pdf", url: "javascript:alert(1)" } }] });
  const fs = add({ resourceType: "Observation", id: "o2", status: "final", code: cc("Mobilität", [], { fr: "Mobilité", it: "Mobilità", en: "Mobility" }), subject: patient, effectiveDateTime: "2026-01-15", valueString: "Gehstock, selbständig im Alltag" });
  const phys = add({ resourceType: "Observation", id: "o3", status: "final", code: cc("Schwerhörigkeit beidseits", [], { fr: "Surdité bilatérale", it: "Ipoacusia bilaterale", en: "Bilateral hearing loss" }), subject: patient, effectiveDateTime: "2023-03-01" });
  return {
    patient, author: [role],
    sections: [
      { title: "Notfallkontakte", loinc: "56864-2", refs: [ehemann, tochter] },
      { title: "Behandelnde Gesundheitsfachperson", loinc: "85847-2", refs: [hausarzt, role] },
      { title: "Reanimationsstatus", loinc: "100822-6", refs: [resus] },
      { title: "Medikation", loinc: "10160-0", refs: [sMet, sAcen, sRam, stopped] },
      { title: "Impfungen", loinc: "11369-6", refs: [v1, v2] },
      { title: "Allergien und Unverträglichkeiten", loinc: "48765-2", refs: [penicillin, nuesse] },
      { title: "Risiken für Behandelnde", loinc: "46467-7", refs: [flag] },
      { title: "Probleme und Diagnosen", loinc: "11450-4", refs: [dm, htn, vhf] },
      { title: "Frühere Probleme", loinc: "11348-0", refs: [stroke] },
      { title: "Frühere Eingriffe", loinc: "47519-4", refs: [proc] },
      { title: "Patientenverfügungen", loinc: "42348-3", refs: [pv] },
      { title: "Andere Dokumente", loinc: "55108-5", refs: [ausweis] },
      { title: "Implantate", loinc: "46264-8", refs: [dus] },
      { title: "Funktioneller Status", loinc: "47420-5", refs: [fs] },
      { title: "Kognitive Beeinträchtigungen", loinc: "66610-7", emptyReason: "nilknown" },
      { title: "Physische Beeinträchtigungen", loinc: "96386-8", refs: [phys] },
      { title: "Schwangerschaft", loinc: "10162-6", emptyReason: "notasked" },
    ],
  };
}));

// 2. French: explicit absence statements, and sections that are merely missing ------------------------------------
write("claire-exemple-fr.json", bundle("Dossier d'urgence – Claire Exemple", "fr-CH", (add) => {
  const patient = add({ resourceType: "Patient", id: "p1", name: name("Exemple", "Claire"), gender: "female", birthDate: "1991-09-30", address: [{ line: ["Rue de l'Exemple 5"], city: "Lausanne", postalCode: "1003", country: "CH" }], communication: [{ language: cc("Français", [["urn:ietf:bcp:47", "fr"]]), preferred: true }] });
  const mere = add({ resourceType: "RelatedPerson", id: "rp1", patient, relationship: [cc("Mère", [["http://terminology.hl7.org/CodeSystem/v3-RoleCode", "MTH"]])], name: name("Exemple", "Odile"), telecom: phone("+41 21 555 03 03") });
  const noProblems = add({ resourceType: "Condition", id: "c0", code: cc("Aucun problème connu", [[SCT, "160245001", "No current problems or disability"]]), subject: patient });
  const asthma = add({ resourceType: "Condition", id: "c9", code: { text: "Données non disponibles", extension: [{ url: "http://hl7.org/fhir/StructureDefinition/data-absent-reason", valueCode: "unknown" }] }, subject: patient });
  const medecin = add({ resourceType: "Practitioner", id: "pra1", name: name("Modèle", "Camille") });
  return {
    patient, author: [medecin],
    sections: [
      { title: "Contacts d'urgence", loinc: "56864-2", refs: [mere] },
      // The author states "no known allergies" explicitly (emptyReason nilknown).
      { title: "Allergies et intolérances", loinc: "48765-2", emptyReason: "nilknown" },
      // "No known problems" as a coded entry instead of an emptyReason.
      { title: "Problèmes et diagnostics", loinc: "11450-4", refs: [noProblems] },
      // The source has NO information on medication. This must never read as "no medication".
      { title: "Médication", loinc: "10160-0", emptyReason: "unavailable" },
      { title: "Statut de réanimation", loinc: "100822-6", emptyReason: "notasked" },
      { title: "Risques pour le personnel", loinc: "46467-7", emptyReason: "withheld" },
      { title: "Dispositifs implantés", loinc: "46264-8", emptyReason: "nilknown" },
      // Present but empty and without any reason: neither "none" nor "unknown".
      { title: "Antécédents chirurgicaux", loinc: "47519-4" },
      { title: "Problèmes (sans valeur)", loinc: "11348-0", refs: [asthma] },
      // No immunisation, advance directive, pregnancy or disability sections at all: not documented.
    ],
  };
}));

// 3. Italian: shuffled order, mixed fullUrl / relative references, one reference that points nowhere ----------------
write("marco-esempio-it.json", bundle("Scheda di emergenza – Marco Esempio", "it-CH", (add) => {
  const patient = add({ resourceType: "Patient", id: "p1", name: name("Esempio", "Marco"), gender: "male", birthDate: "1973-11-02", address: [{ line: ["Via Esempio 3"], city: "Lugano", postalCode: "6900", country: "CH" }] }, "http");
  const moglie = add({ resourceType: "RelatedPerson", id: "rp1", patient, relationship: [cc("Moglie", [["http://terminology.hl7.org/CodeSystem/v3-RoleCode", "WIFE"]])], name: name("Esempio", "Giulia"), telecom: phone("+41 91 555 04 04") }, "http");
  const allergy = add({ resourceType: "AllergyIntolerance", id: "al1", clinicalStatus: cc("attivo", [["http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical", "active"]]), type: "allergy", category: ["environment"], criticality: "high", code: cc("Veleno di api", [[SCT, "288328004", "Bee venom"]]), patient, reaction: [{ manifestation: [cc("Shock anafilattico")], severity: "severe" }] }, "http");
  const cond = add({ resourceType: "Condition", id: "c1", clinicalStatus: cc("attivo", [["http://terminology.hl7.org/CodeSystem/condition-clinical", "active"]]), code: cc("Asma bronchiale", [[SCT, "195967001", "Asthma"]]), subject: patient, onsetDateTime: "1985-01-01" }, "http");
  const med = add({ resourceType: "MedicationRequest", id: "mr1", status: "active", intent: "order", medicationCodeableConcept: cc("Salbutamolo spray 100 µg", [[ATC, "R03AC02"]]), subject: patient, dosageInstruction: [{ text: "2 spruzzi al bisogno", asNeededBoolean: true, route: cc("per inalazione"), doseAndRate: [{ doseQuantity: { value: 2, unit: "spruzzi" } }] }] }, "http");
  const dangling = { reference: "Condition/does-not-exist" };
  const dangling2 = { reference: "MedicationStatement/also-missing" };
  return {
    patient,
    // Resources are emitted in reverse so that the Composition comes last and every reference points "forward".
    order: (entries, comp) => [...entries.reverse(), comp],
    sections: [
      { title: "Problemi e diagnosi", loinc: "11450-4", refs: [cond, dangling] },
      { title: "Farmaci", loinc: "10160-0", refs: [med, dangling2] },
      { title: "Allergie e intolleranze", loinc: "48765-2", refs: [allergy] },
      { title: "Contatti di emergenza", loinc: "56864-2", refs: [moglie] },
      { title: "Vaccinazioni", loinc: "11369-6", refs: [{ reference: "Immunization/missing-1" }] },
    ],
  };
}));

// 4. English: no Composition, as returned by a plain FHIR server search ------------------------------------------
write("sam-example-en-no-composition.json", {
  resourceType: "Bundle",
  type: "collection",
  entry: [
    { resource: { resourceType: "Observation", id: "bp", status: "final", code: cc("Blood pressure", [[LOINC, "85354-9"]]), subject: { reference: "Patient/p1" } } },
    { resource: { resourceType: "Condition", id: "c1", clinicalStatus: cc("Active", [["http://terminology.hl7.org/CodeSystem/condition-clinical", "active"]]), code: cc("Chronic kidney disease", [[SCT, "709044004", "Chronic kidney disease"]]), subject: { reference: "Patient/p1" } } },
    { resource: { resourceType: "Patient", id: "p1", name: name("Example", "Sam"), gender: "male", birthDate: "1967-02-20" } },
    { resource: { resourceType: "Immunization", id: "i1", status: "completed", vaccineCode: cc("Influenza vaccine", [[ATC, "J07BB02"]]), patient: { reference: "Patient/p1" }, occurrenceDateTime: "2025-10-02" } },
    { resource: { resourceType: "AllergyIntolerance", id: "a1", clinicalStatus: cc("Active", [["http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical", "active"]]), criticality: "high", code: cc("Latex allergy", [[SCT, "300916003", "Latex allergy"]]), patient: { reference: "Patient/p1" } } },
  ],
});

// 5. Inputs the viewer must reject without crashing --------------------------------------------------------------
write("edge/not-fhir.json", { hello: "world", items: [1, 2, 3] });
write("edge/bundle-without-patient.json", { resourceType: "Bundle", type: "collection", entry: [{ resource: { resourceType: "Condition", id: "x", code: { text: "Orphan condition" } } }, { resource: "not a resource" }, {}] });
console.log("examples written");
