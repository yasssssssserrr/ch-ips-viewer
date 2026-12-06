export interface ExampleDef {
  id: string;
  file: string;
  /** Key under `examples.` in the translation files. */
  key: "hanna" | "claire" | "marco" | "sam" | "notFhir" | "noPatient";
  group: "synthetic" | "edge";
}

export const EXAMPLES: ExampleDef[] = [
  { id: "hanna", file: "hanna-beispiel-de.json", key: "hanna", group: "synthetic" },
  { id: "claire", file: "claire-exemple-fr.json", key: "claire", group: "synthetic" },
  { id: "marco", file: "marco-esempio-it.json", key: "marco", group: "synthetic" },
  { id: "sam", file: "sam-example-en-no-composition.json", key: "sam", group: "synthetic" },
  { id: "not-fhir", file: "edge/not-fhir.json", key: "notFhir", group: "edge" },
  { id: "no-patient", file: "edge/bundle-without-patient.json", key: "noPatient", group: "edge" },
];

export const exampleUrl = (file: string) => `${import.meta.env.BASE_URL}examples/${file}`;
