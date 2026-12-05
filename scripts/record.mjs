// Backup video: records /story?autoplay=1 to docs/demo.webm. Usage: node scripts/record.mjs [baseUrl]
import { chromium } from "@playwright/test";
import fs from "node:fs";

const base = process.argv[2] ?? "http://localhost:3200";
fs.mkdirSync("docs/_rec", { recursive: true });
const browser = await chromium.launch({ channel: process.env.CHROME_PATH ? undefined : "chrome", executablePath: process.env.CHROME_PATH });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: "docs/_rec", size: { width: 1280, height: 720 } } });
const page = await ctx.newPage();
await page.goto(`${base}/story?autoplay=1`);
const t0 = Date.now();
while (Date.now() - t0 < 150_000) {
  if (Number(await page.getByTestId("story").getAttribute("data-beat")) === 10) { await page.waitForTimeout(9000); break; }
  await page.waitForTimeout(500);
}
const video = page.video();
await ctx.close();
await video.saveAs("docs/demo.webm");
fs.rmSync("docs/_rec", { recursive: true, force: true });
await browser.close();
console.log("docs/demo.webm", (fs.statSync("docs/demo.webm").size / 1e6).toFixed(1) + " MB");
