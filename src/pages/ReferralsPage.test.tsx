import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "@/i18n";
import type { Json } from "@/fhir/read";
import type { ValidationResult } from "@/validation/client";
import { ReferralsPage } from "./ReferralsPage";

const validateBundleMock = vi.fn<(url: string, bundle: unknown) => Promise<ValidationResult>>();

vi.mock("@/validation/client", () => ({
  loadValidatorUrl: () => "http://localhost:8080",
  saveValidatorUrl: vi.fn(),
  validateBundle: (url: string, bundle: unknown) => validateBundleMock(url, bundle),
}));

const hasPlacerId = (bundle: unknown): boolean => {
  const entries = ((bundle as Json)?.entry as { resource?: Json }[]) ?? [];
  const sr = entries.find((e) => e.resource?.resourceType === "ServiceRequest")?.resource;
  return Array.isArray(sr?.identifier) && sr.identifier.length > 0;
};

beforeEach(() => {
  localStorage.clear();
  validateBundleMock.mockReset();
});

describe("ReferralsPage", () => {
  it("runs fail -> fix -> valid -> send -> open in Specialist Queue with patient summary", async () => {
    const user = userEvent.setup();
    validateBundleMock.mockImplementation(async (_url, bundle) =>
      hasPlacerId(bundle)
        ? { ok: true, report: { valid: true, counts: { warning: 1 }, profiles: ["http://fhir.ch/ig/ch-etoc/StructureDefinition/ch-etoc-document"], issues: [] } }
        : {
            ok: true,
            report: {
              valid: false,
              counts: { error: 1 },
              profiles: ["http://fhir.ch/ig/ch-etoc/StructureDefinition/ch-etoc-document"],
              issues: [{ severity: "error", path: "Bundle.entry[3].resource", message: "ServiceRequest.identifier: minimum required = 1, but only found 0" }],
            },
          },
    );

    render(<ReferralsPage />);

    // 1. Failing demo starts with missing Placer Order ID
    await user.click(screen.getByTestId("btn-validate"));
    expect(await screen.findByTestId("placer-id-flagged")).toBeInTheDocument();
    expect(screen.getByTestId("btn-send")).toBeDisabled();

    // 2. Fix the flagged field and re-validate
    await user.type(screen.getByTestId("input-placer-id"), "REF-2026-042");
    await user.click(screen.getByTestId("btn-validate"));
    expect(await screen.findByText("Valid CH eTOC Document Bundle")).toBeInTheDocument();
    expect(screen.getByTestId("btn-send")).toBeEnabled();

    // 3. Send once (button disables after send to prevent duplicates)
    await user.click(screen.getByTestId("btn-send"));
    expect(screen.getByTestId("sent-banner")).toBeInTheDocument();
    expect(screen.getByTestId("btn-send")).toBeDisabled();

    // 4. Open Specialist Queue and verify referral + reused patient summary
    await user.click(screen.getByTestId("btn-open-queue"));
    const detail = screen.getByTestId("queue-detail");
    expect(within(detail).getByText("Cardiology evaluation for exertional chest pain")).toBeInTheDocument();
    expect(within(detail).getByTestId("patient-name")).toHaveTextContent("Susanna Ufferer");
    expect(within(detail).getByTestId("emergency-overview")).toBeInTheDocument();
  });

  it("ignores a stale valid response if the GP edits the form while validation is in flight", async () => {
    const user = userEvent.setup();
    let resolvePending!: (r: ValidationResult) => void;
    validateBundleMock.mockImplementationOnce(
      () => new Promise<ValidationResult>((resolve) => { resolvePending = resolve; }),
    );

    render(<ReferralsPage />);
    await user.click(screen.getByTestId("preset-valid"));
    await user.click(screen.getByTestId("btn-validate"));

    // Edit form while validation is still pending
    await user.clear(screen.getByTestId("input-placer-id"));
    resolvePending({ ok: true, report: { valid: true, counts: {}, profiles: [], issues: [] } });
    await Promise.resolve();

    expect(screen.queryByTestId("referral-validation-report")).toBeNull();
    expect(screen.getByTestId("btn-send")).toBeDisabled();
  });
});
