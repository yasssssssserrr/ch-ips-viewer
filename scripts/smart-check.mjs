// Manual check against the public SMART sandbox (synthetic data only). Not part of CI: it needs the internet.
import { chromium } from "@playwright/test";

const base = process.env.BASE_URL ?? "http://localhost:4173";
const mode = process.argv[2] ?? "open";
const browser = await chromium.launch({ channel: "chrome" });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 1500 } })).newPage();
page.on("response", (r) => r.status() >= 400 && console.log(r.status(), r.url()));
await page.addInitScript(() => localStorage.setItem("ch-ips-viewer.language", "en"));

if (mode === "open") {
  const id = process.argv[3];
  await page.goto(`${base}/launch.html?iss=${encodeURIComponent("https://r4.smarthealthit.org")}&patientId=${id}`);
} else {
  await page.goto(`${base}/index.html#/connect`);
  await page.getByTestId("base-url").fill("https://launch.smarthealthit.org/v/r4/fhir");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByTestId("launch").click();
  console.log("at", page.url());
  await page.waitForTimeout(4000);
  await page.screenshot({ path: "docs/screenshots/_launcher.png" });
  console.log(await page.locator("body").innerText().then((t) => t.slice(0, 600)));
}
await page.getByTestId("patient-name").waitFor({ timeout: 40000 }).catch(() => console.log("no patient shown; at", page.url()));
console.log("source:", await page.getByTestId("source-indicator").textContent().catch(() => "-"));
console.log("patient:", await page.getByTestId("patient-name").textContent().catch(() => "-"));
console.log(await page.locator("[data-section]").evaluateAll((els) => els.map((e) => `${e.dataset.section}=${e.dataset.status}`).join(" ")));
await page.screenshot({ path: `docs/screenshots/_smart-${mode}.png`, fullPage: false });
await browser.close();
