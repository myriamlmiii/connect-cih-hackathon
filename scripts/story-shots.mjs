// Screenshots of the Story Mode beats (evidence + wireframe source). Usage: node scripts/story-shots.mjs [baseUrl] [outDir]
import { chromium } from "@playwright/test";
import fs from "node:fs";

const base = process.argv[2] ?? "http://localhost:3100";
const out = process.argv[3] ?? "docs/story-shots";
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.CHROME_PATH ? undefined : "chrome", executablePath: process.env.CHROME_PATH });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
page.on("pageerror", (e) => errors.push(String(e)));
const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
const wait = (ms) => page.waitForTimeout(ms);

await page.goto(`${base}/story`);
await wait(3800); await shot("b1-cold-open");
await page.keyboard.press("ArrowRight"); await wait(2600); await shot("b2-today-vs-connect");
await page.keyboard.press("ArrowRight"); await wait(6000); await shot("b3a-onboarding");
await wait(13000); await shot("b3b-card-ready");
await page.keyboard.press("ArrowRight"); await wait(1500); await shot("b4a-end-shift");
await page.keyboard.press("ArrowRight"); await wait(4800); await shot("b4b-notification");
await wait(5500); await shot("b4c-paid");
await page.keyboard.press("ArrowRight"); await wait(3800); await shot("b5-jars");
await page.keyboard.press("ArrowRight"); await wait(1800); await shot("b6a-cash-coin");
await wait(3500); await shot("b6b-112-paid");
await page.keyboard.press("ArrowRight"); await wait(2000); await shot("b7a-declaration");
await wait(4500); await shot("b7b-guard-day90");
await page.keyboard.press("ArrowRight"); await wait(2800); await shot("b8a-score-ring");
await wait(3500); await shot("b8b-offer-sofac");
await page.keyboard.press("ArrowRight"); await wait(4800); await shot("b9-bank-side");
await page.keyboard.press("ArrowRight"); await wait(1500); await shot("b10a-glovo-shell");
await wait(4500); await shot("b10b-cih-mobile-closing");
await page.keyboard.press("a"); await wait(700); await shot("api-drawer");
await page.keyboard.press("a"); await page.keyboard.press("p"); await wait(500); await shot("presenter-notes");
console.log(errors.length ? "CONSOLE ERRORS:\n" + errors.join("\n") : "no console errors");
await browser.close();
