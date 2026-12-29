import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem("ch-ips-viewer.language")) localStorage.setItem("ch-ips-viewer.language", "en"); });
  await page.goto("/index.html");
});

test("loads an example, marks it as demo data and shows the emergency overview first", async ({ page }) => {
  await page.getByTestId("example-hanna").click();
  await expect(page.getByTestId("patient-name")).toHaveText("Hanna Beispiel");
  await expect(page.getByTestId("source-indicator")).toHaveAttribute("data-kind", "example");
  await expect(page.getByTestId("critical-allergies")).toContainText("Penicillin allergy");
  await expect(page.getByRole("link", { name: "+41 79 555 01 01" }).first()).toHaveAttribute("href", "tel:+41795550101");
});

test("absent data is never shown as a negative finding", async ({ page }) => {
  await page.getByTestId("example-claire").click();
  const meds = page.locator('[data-section="medications"]');
  await expect(meds).toContainText("The source has no information");
  await expect(meds).not.toContainText("none known");
  await expect(page.locator('[data-section="allergies"]')).toContainText("The source states: none known");
  await expect(page.locator('[data-section="immunizations"]')).toHaveCount(0);
});

test("language selector persists and translates the interface", async ({ page }) => {
  await page.getByTestId("example-hanna").click();
  await page.getByTestId("language-select").selectOption("fr");
  await expect(page.getByTestId("critical-allergies")).toContainText("Allergie à la pénicilline");
  await page.reload();
  await expect(page.getByTestId("language-select")).toHaveValue("fr");
});

test("uploading a file replaces the previous patient; bad files show an error", async ({ page }) => {
  await page.getByTestId("example-hanna").click();
  await page.getByTestId("file-input").setInputFiles("public/examples/marco-esempio-it.json");
  await expect(page.getByTestId("patient-name")).toHaveText("Marco Esempio");
  await expect(page.getByText("Hanna Beispiel")).toHaveCount(0);
  await expect(page.getByTestId("source-indicator")).toHaveAttribute("data-kind", "upload");
  await page.getByTestId("file-input").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from(readFileSync("public/examples/edge/not-fhir.json")) });
  await expect(page.getByTestId("error")).toContainText("not a FHIR Bundle");
  await expect(page.getByTestId("patient-name")).toHaveCount(0);
});

test("phone layout has no horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.getByTestId("example-hanna").click();
  await page.getByTestId("patient-name").waitFor();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("connect page validates the configuration and keeps it", async ({ page }) => {
  await page.goto("/index.html#/connect");
  await page.getByTestId("base-url").fill("http://example.org/fhir");
  await page.getByTestId("launch").click();
  await expect(page.getByRole("alert")).toContainText("must use https");
  await page.getByTestId("base-url").fill("https://example.org/fhir");
  await page.getByRole("button", { name: "Save" }).click();
  await page.reload();
  await expect(page.getByTestId("base-url")).toHaveValue("https://example.org/fhir");
});

test("optional validator: nothing is sent until the user clicks, then the report is shown", async ({ page }) => {
  let posted = 0;
  await page.route("http://validator.test/api/validate", async (route) => {
    posted += 1;
    await route.fulfill({
      status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({ valid: false, counts: { error: 1 }, profiles: ["http://fhir.ch/ig/ch-ips"], issues: [{ severity: "error", message: "Patient.name missing", entry: 1 }] }),
    });
  });
  await page.getByTestId("example-hanna").click();
  await expect(page.getByTestId("validation")).toBeVisible();
  expect(posted).toBe(0);
  await page.getByLabel("Validator URL").fill("http://validator.test");
  await page.getByRole("button", { name: "Validate" }).click();
  await expect(page.getByTestId("validation-report")).toContainText("Patient.name missing");
  expect(posted).toBe(1);
});

test("referrals page follows the selected language", async ({ page }) => {
  await page.getByTestId("language-select").selectOption("fr");
  await page.goto("/index.html#/referrals");
  await expect(page.getByRole("heading", { name: "Demandes CH eTOC" })).toBeVisible();
  await expect(page.getByTestId("btn-validate")).toHaveText("Valider selon CH eTOC");
});
