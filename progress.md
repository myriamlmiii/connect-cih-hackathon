# Progress

## Phase 0 — Setup ✅ (27 Nov 2026)
- `SPEC.md` written from the team brief; resolved defaults and open assumptions listed in sections 9–10.
- Monorepo scaffolded; `CLAUDE.md`; `.claude/settings.json` (deny `.env*`/secrets, Stop hook → `node scripts/check.mjs`).
- Brand assets: CIH Bank, CIH mark, Lana Cash, Sofac (transparent PNGs) in `assets/brand/`. Glovo logo: drop `glovo.svg` or `glovo.png` in `apps/courier/public/brand/` (renders as text until then).
- Cross-platform scripts: `npm run setup | dev | test | test:api | e2e | openapi`.

## Phase 1 — Core journey ✅ (27 Nov 2026)
- Domain (pure, int centimes): netting, split waterfall, cumulative tax/CNSS, declaration, 80k Guard projection + reserve.
- Mock CIH API (standalone FastAPI, OpenAPI in `services/mock-cih/openapi.yaml`), `CIHClient` interface, HTTP adapter (only file aware of the wire format), in-process mode for offline demos.
- Glovo webhook (HMAC-SHA256, idempotent on shift_id, consent required), weekly settlement, privacy endpoint for the platform.
- Glovo simulator + presenter actions: next shift, shift with cash (312 / 200 → 112), quarter end (Q1 = exactly MAD 21,000).
- Courier app screens 1–7 in FR / AR (RTL) / EN, mock biometric/PIN lock, presenter panel (`?presenter=1` or key P).

### Independent review (read-only reviewer, against SPEC.md) — fixed
1. Concurrent "Get paid now" requests could double-write the ledger → atomic claim (`available → claiming` with a row-count check) + unique payout per shift. Regression test fires 6 parallel claims.
2. A declaration could be confirmed before quarter end and freeze stale figures → confirm/pay only accept the quarter that has ended. Test added.
3. Platform-sent withholding did not change the 1% base → the part the client withheld on is excluded from the taxable base; replays with a different withholding are a 409. Test added.
4. Wallet always said "tax already saved" → readiness now carries `already_saved`; the pots-match line only shows when true.
5. 80k Guard copy implied the client bears the 30% → reworded in FR/EN/AR: the client withholds and pays the tax office; payouts are lower.
6. Declaration label for the over-threshold turnover was wrong → relabelled.
Also fixed: onboarding dead-end on `identity_checked`, split save error state, chart legend shows the 80k reserve, banner copy "Get paid today", quarter-end presenter note.

Open nits (not blocking the demo): biometric unlock needs no credential and tokens never expire (fine offline; harden before any public deploy in Phase 3); a leftover 80k reserve is not released at year end; the payout-time Guard projection counts only paid shifts while the Guard screen counts all received shifts.

### Evidence
- `pytest`: 43 passed (domain unit tests incl. 2,000 generated split cases; API journey, webhook security, privacy, idempotency, determinism, concurrency, review regressions).
- `tsc --noEmit` (courier): clean. `next build`: clean.
- Playwright: 2 passed — full journey screens 1–7 (12.3 s) and Arabic RTL.
- Live check: quarter end → 65 shifts, turnover 21,000.00, tax pot 210.00, ledger == CIH balance; Guard crossing 1 Dec 2027, reserve target 2,139.99.

## Next — Phase 2
Synthetic data generator, income score (GradientBoosting + SHAP reasons), passport, Sofac advance (8% of each payout), CIH Risk Console, Platform Console, CIH Mobile mirror.

## 28 Nov 2026 — Darija replaces French
- New `apps/courier/src/i18n/ary.json` (Moroccan Darija, Arabic script); `fr.json` removed. Locale code `ary`, default, RTL. Switcher: الدارجة / عربية / EN. Fallback dictionary is now English.
- CIH Mobile transaction labels and channels and the partner-garage label are translated (they were French in every language).
- `scripts-package.mjs`: fixed Windows path separators (the offline package kept `./_next` references on Windows).
- e2e expectations updated to Darija (date "1 دجنبر 2027", amounts "3.000,00"); not re-run yet (needs `npx playwright install chromium`).
- Glovo logo added: `apps/courier/public/brand/glovo.svg` (teal wordmark, Wikimedia Commons File:Glovo_teal_logo.svg); wired in `partner.ts`.

## 5 Dec 2026 — Connect rebrand + Story Mode (branch `story-mode`)
Product renamed **Connect** (read Khlass = Connect in code; user-facing text says Connect, internal names unchanged).
- **Phase 1 ✅** Brand: logo assets (`scripts/make-brand.py`), teal/orange palette in `globals.css`, title/favicon, Connect tab, card, "powered by CIH Bank & Lana Cash". v3 onboarding: id → selfie → **contract** → OTP (signs it) → consent → "Your Connect card is ready — powered by Lana Cash". `/story` route: 16:9 stage, keys (→ Space ← 1–0 R M F), beats 1–6 with phone, money ribbon and clock. Evidence: `docs/story-shots/`, `node scripts/story-shots.mjs`.
- **Phase 2 ✅** Beats 7–10 (time-lapse with day counter + sparkline, score ring 827 + Sofac offer, CIH console three cards + weekly Glovo→CIH coin, Glovo→CIH Mobile morph + "Connect × CIH Bank" card), Web Audio payout chime (`M` mutes), `A` API drawer (`src/lib/api-calls.ts`), `P` presenter notes, `?autoplay=1` (~96 s). Evidence: `docs/story-shots/`, `node scripts/story-autoplay.mjs`.
- Dev notes: repo lives at a short path (Windows path limits); `npm install` needed `--userconfig` pointing at an empty npmrc on a machine whose user npmrc sets `allow-scripts`. `node scripts/serve-out.mjs` serves the static export with clean URLs (`/story`).
- **Phase 3 ✅** Juror mode `?mode=juror` (phone-only, big End shift → notification → real app, local state; works on `/` and `/story`), live Darija/English switch on stage (`L`), `npm run serve` (static export on :3200, all interfaces), `npm run qr [url]` → `docs/qr-juror.png` (default = this laptop's LAN address). Not done: hosted deploy (Vercel) — needs the team's account; build is `apps/courier/out`. Known copy nit: the receipt still says "Paid into your CIH account".

## 5–6 Dec 2026 — Final deliverables
Prototype declared final. Added `docs/API_INTEGRATION_NOTE.md`, `docs/ARCHITECTURE.md` (Mermaid), `npm run wireframes` → `docs/wireframes/*.png` + `board.png`, `npm run record` → `docs/demo.webm` (needs `npx playwright install ffmpeg` once), README rewritten for Connect, package description updated.
