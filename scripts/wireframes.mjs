// Wireframes: every Story Mode beat and every phone screen, plus one board in journey order.
// Usage: node scripts/wireframes.mjs [baseUrl]   (needs the static export served: npm run serve)
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const base = process.argv[2] ?? "http://localhost:3200";
const dir = "docs/wireframes";
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: process.env.CHROME_PATH ? undefined : "chrome", executablePath: process.env.CHROME_PATH });
const items = []; // { file, label, group } in journey order

// 1. Story Mode beats (each on a fresh page, captured once its choreography has settled)
const beats = [
  [1, "Cold open", 3800], [2, "Today vs Connect", 2800], [3, "The plugin", 21000], [4, "End shift", 12500], [5, "The jars", 4200],
  [6, "Customer cash", 7500], [7, "Time-lapse", 7500], [8, "Credit", 8200], [9, "The bank side", 5200], [10, "Plugin proof + close", 6200],
];
for (const [n, label, ms] of beats) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(`${base}/story?beat=${n}`);
  if (n === 4) { await page.waitForTimeout(1800); await page.keyboard.press("ArrowRight"); }
  await page.waitForTimeout(ms);
  const file = `beat-${String(n).padStart(2, "0")}.png`;
  await page.screenshot({ path: `${dir}/${file}` });
  items.push({ file, label: `Beat ${n} · ${label}`, group: "Story Mode (stage, 16:9)" });
  await page.close();
}

// 2. Phone screens, in journey order. Onboarding is walked through with real clicks; the rest are demo scenes.
const page = await browser.newPage({ viewport: { width: 1280, height: 920 } });
const phone = page.getByTestId("phone");
const snap = async (name, label) => { await page.waitForTimeout(700); await phone.screenshot({ path: `${dir}/${name}.png` }); items.push({ file: `${name}.png`, label, group: "Phone screens (Darija)" }); };
const click = async (id) => { await page.getByTestId(id).click(); };

await page.goto(`${base}/#home`); await page.waitForTimeout(1200); await snap("screen-01-glovo-home", "Glovo home + Connect banner");
await click("banner-cta"); await snap("screen-02-welcome", "Welcome");
await click("welcome-cta"); await snap("screen-03-cnie", "CNIE photo");
await click("capture-id"); await page.waitForTimeout(1800); await click("next"); await snap("screen-04-selfie", "Selfie");
await click("capture-selfie"); await page.waitForTimeout(2000); await click("next"); await snap("screen-05-contract", "Contract summary");
await click("contract-accept"); await snap("screen-06-otp", "SMS code signs the contract");
await click("otp-autofill"); await page.waitForTimeout(2200); await snap("screen-07-consent", "Data consent");
await click("consent-accept"); await page.waitForTimeout(800); await snap("screen-08-card-ready", "Connect card ready");
await click("next"); await snap("screen-09-split", "Smart Split");
const scenes = [
  ["payday", "screen-10-paid-tonight", "Paid tonight (MAD 312)"],
  ["receipt", "screen-11-receipt", "Payout receipt"],
  ["cash-day", "screen-12-cash-day", "Cash day (312 − 200 = 112)"],
  ["pots", "screen-13-pots", "Pots and weekly chart"],
  ["declaration", "screen-14-declaration", "Quarter declaration"],
  ["guard", "screen-15-guard", "80k Guard"],
  ["passport", "screen-16-passport", "Income passport (score 827)"],
  ["advance", "screen-17-advance", "Sofac advance (MAD 3,000)"],
  ["repayment", "screen-18-repayment", "Payout with 8% repayment"],
  ["cih-mobile", "screen-19-cih-mobile", "Same module in CIH Mobile"],
];
for (const [scene, name, label] of scenes) {
  await page.goto(`${base}/#${scene}`); await page.reload(); await page.waitForTimeout(1800);
  await snap(name, label);
}
await page.goto(`${base}/#console`); await page.reload(); await page.waitForTimeout(1800);
await page.screenshot({ path: `${dir}/screen-20-cih-console.png` });
items.push({ file: "screen-20-cih-console.png", label: "CIH risk console", group: "Phone screens (Darija)" });
await page.close();

// 3. The board: everything on one page, in journey order
const groups = [...new Set(items.map((i) => i.group))];
const html = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;padding:48px;background:#F6F5F0;font-family:system-ui,sans-serif;color:#1d1d1b;width:2400px}
h1{font-size:44px;margin:0 0 8px;color:#0E5F7A}h2{font-size:28px;margin:40px 0 16px}p.s{margin:0;color:#545b66;font-size:20px}
.g{display:flex;flex-wrap:wrap;gap:24px}figure{margin:0}figure img{display:block;border-radius:14px;box-shadow:0 6px 24px rgba(0,0,0,.15)}
figcaption{margin-top:8px;font-size:18px;color:#545b66}.beat img{width:560px}.screen img{height:560px}</style>
<h1>Connect — wireframes</h1><p class="s">Story Mode beats and every phone screen, in journey order. Concept prototype — not affiliated with Glovo.</p>
${groups.map((g) => `<h2>${g}</h2><div class="g">${items.filter((i) => i.group === g).map((i) => `<figure class="${g.startsWith("Story") ? "beat" : "screen"}"><img src="${i.file}"><figcaption>${i.label}</figcaption></figure>`).join("")}</div>`).join("")}`;
fs.writeFileSync(`${dir}/board.html`, html);
const bp = await browser.newPage({ viewport: { width: 2496, height: 900 } });
await bp.goto(pathToFileURL(path.resolve(`${dir}/board.html`)).href);
await bp.waitForTimeout(800);
await bp.screenshot({ path: `${dir}/board.png`, fullPage: true });
fs.rmSync(`${dir}/board.html`);
await browser.close();
console.log(`${items.length} wireframes + board.png in ${dir}`);
