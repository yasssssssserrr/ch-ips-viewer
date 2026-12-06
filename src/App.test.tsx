import { readFileSync } from "node:fs";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { App } from "./App";
import { ViewerProvider, useViewer } from "./state/viewer";

// SMART restore is covered by e2e; here no session exists.
vi.mock("@/smart/session", () => ({ restoreConnection: async () => undefined, logout: () => {}, isExpired: () => false, fetchPatientBundle: async () => ({ bundle: {}, failedTypes: [] }) }));

const file = (name: string) => readFileSync(`public/examples/${name}`, "utf8");
let load: (text: string, name: string) => void;
function Grab() { load = useViewer().loadText; return null; }

function mount() {
  render(<MemoryRouter><ViewerProvider><Grab /><App /></ViewerProvider></MemoryRouter>);
}

beforeEach(async () => { await act(() => i18n.changeLanguage("en")); });

describe("viewer", () => {
  it("shows the start panel with no data", () => {
    mount();
    expect(screen.getByTestId("dropzone")).toBeInTheDocument();
  });

  it("renders absent information as such, never as a negative finding", () => {
    mount();
    act(() => load(file("claire-exemple-fr.json"), "claire.json"));
    const meds = document.querySelector('[data-section="medications"]') as HTMLElement;
    expect(within(meds).getByText("The source has no information")).toBeInTheDocument();
    expect(within(meds).queryByText(/none known/i)).toBeNull();
    const allergies = document.querySelector('[data-section="allergies"]') as HTMLElement;
    expect(within(allergies).getByText("The source states: none known")).toBeInTheDocument();
    // sections missing from the document say so instead of claiming "none"
    const overview = screen.getByTestId("emergency-overview");
    expect(within(overview).getByText("Not asked")).toBeInTheDocument();
    expect(document.querySelector('[data-section="immunizations"]')).toBeNull();
  });

  it("shows 'Not documented' for a missing core section", () => {
    mount();
    act(() => load(file("sam-example-en-no-composition.json"), "sam.json"));
    const meds = document.querySelector('[data-section="medications"]') as HTMLElement;
    expect(within(meds).getByText("Not documented")).toBeInTheDocument();
  });

  it("marks critical allergies and links phone numbers", () => {
    mount();
    act(() => load(file("hanna-beispiel-de.json"), "hanna.json"));
    const crit = screen.getByTestId("critical-allergies");
    expect(within(crit).getByText("Penicillin allergy")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "+41 79 555 01 01" })[0]).toHaveAttribute("href", "tel:+41795550101");
  });

  it("switches language and uses the source's own translation, falling back to the original", async () => {
    mount();
    act(() => load(file("hanna-beispiel-de.json"), "hanna.json"));
    await act(() => i18n.changeLanguage("fr"));
    expect(within(screen.getByTestId("critical-allergies")).getByText("Allergie à la pénicilline")).toBeInTheDocument();
    // no French wording in the source for this reaction: the original text is shown unchanged
    expect(screen.getAllByText(/Hautausschlag/).length).toBeGreaterThan(0);
  });

  it("replaces the previous patient when another file is loaded", () => {
    mount();
    act(() => load(file("hanna-beispiel-de.json"), "a.json"));
    expect(screen.getByTestId("patient-name")).toHaveTextContent("Hanna Beispiel");
    act(() => load(file("marco-esempio-it.json"), "b.json"));
    expect(screen.getByTestId("patient-name")).toHaveTextContent("Marco Esempio");
    expect(screen.queryByText("Hanna Beispiel")).toBeNull();
  });

  it("shows a parse error and no patient for non-FHIR JSON", async () => {
    mount();
    act(() => load(file("edge/not-fhir.json"), "x.json"));
    expect(await screen.findByTestId("error")).toHaveTextContent("not a FHIR Bundle");
    expect(screen.queryByTestId("patient-name")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByTestId("dropzone")).toBeInTheDocument();
  });

  it("labels the viewer as a structural parse", () => {
    mount();
    act(() => load(file("hanna-beispiel-de.json"), "a.json"));
    expect(screen.getByText("Structural parse, not profile validation")).toBeInTheDocument();
  });
});
