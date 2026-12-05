// Screenshots of juror mode (phone viewport) and the live English switch. Usage: node scripts/juror-shots.mjs [baseUrl]
import { chromium } from "@playwright/test";
const base = process.argv[2] ?? "http://localhost:3200";
const out = "docs/story-shots";
const browser = await chromium.launch({ channel: process.env.CHROME_PATH ? undefined : "chrome", executablePath: process.env.CHROME_PATH });
const errors = [];
const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
phone.on("pageerror", (e) => errors.push(String(e)));
await phone.goto(`${base}/?mode=juror`);
await phone.waitForTimeout(1200); await phone.screenshot({ path: `${out}/juror-1-lock.png` });
await phone.getByTestId("juror-end-shift").click(); await phone.waitForTimeout(900); await phone.screenshot({ path: `${out}/juror-2-notification.png` });
await phone.getByTestId("notification").click(); await phone.waitForTimeout(900); await phone.screenshot({ path: `${out}/juror-3-wallet.png` });
await phone.getByTestId("get-paid").click(); await phone.waitForTimeout(1800); await phone.screenshot({ path: `${out}/juror-4-paid.png` });
const stage = await browser.newPage({ viewport: { width: 1280, height: 720 } });
stage.on("pageerror", (e) => errors.push(String(e)));
await stage.goto(`${base}/story?beat=6`); await stage.waitForTimeout(2500); await stage.keyboard.press("l"); await stage.waitForTimeout(4500);
await stage.screenshot({ path: `${out}/b6-english-phone.png` });
console.log(errors.length ? errors.join("\n") : "no page errors");
await browser.close();
