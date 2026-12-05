// Plays /story?autoplay=1 from start to finish and reports console errors. Usage: node scripts/story-autoplay.mjs [baseUrl]
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3200";
const browser = await chromium.launch({ channel: process.env.CHROME_PATH ? undefined : "chrome", executablePath: process.env.CHROME_PATH });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
page.on("pageerror", (e) => errors.push(String(e)));
const t0 = Date.now();
await page.goto(`${base}/story?autoplay=1`);
const seen = [];
while (Date.now() - t0 < 150_000) {
  const b = Number(await page.getByTestId("story").getAttribute("data-beat"));
  if (seen.at(-1) !== b) { seen.push(b); console.log(`beat ${b} at ${((Date.now() - t0) / 1000).toFixed(1)}s`); }
  if (b === 10) { await page.waitForTimeout(8000); break; }
  await page.waitForTimeout(500);
}
console.log("beats seen:", seen.join(","));
console.log(errors.length ? "CONSOLE ERRORS:\n" + errors.join("\n") : "no console errors");
await browser.close();
process.exit(seen.join(",") === "1,2,3,4,5,6,7,8,9,10" && !errors.length ? 0 : 1);
