// Takes the README screenshots from a running preview server (npm run build && npx vite preview --port 4173).
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = process.env.BASE_URL ?? "http://localhost:4173";
const out = new URL("../docs/screenshots/", import.meta.url);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.CI ? undefined : "chrome" });

async function shot(name, { lang, example, width, height, fullPage = false, scrollTo }) {
  const ctx = await browser.newContext({ viewport: { width, height }, locale: lang, deviceScaleFactor: 2 });
  await ctx.addInitScript((l) => localStorage.setItem("ch-ips-viewer.language", l), lang);
  const page = await ctx.newPage();
  await page.goto(`${base}/index.html`);
  await page.getByTestId(`example-${example}`).click();
  await page.getByTestId("patient-name").waitFor();
  if (scrollTo) await page.locator(scrollTo).scrollIntoViewIfNeeded();
  await page.screenshot({ path: new URL(`${name}.png`, out).pathname.replace(/^\/([A-Z]:)/, "$1"), fullPage });
  await ctx.close();
}

await shot("desktop-de", { lang: "de", example: "hanna", width: 1280, height: 1500 });
await shot("desktop-fr-absent", { lang: "fr", example: "claire", width: 1280, height: 1500 });
await shot("mobile-it", { lang: "it", example: "marco", width: 390, height: 1700 });
await browser.close();
