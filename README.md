# Khlass

**CIH owns the payout of Morocco's platform workers: paid today, compliant automatically, bankable in 3 months instead of 24.**

Prototype for the CIH Bank "Seamless Banking" hackathon (Track 2: micro-businesses, freelancers and self-employed). A Khlass tab inside the Glovo courier app opens a CIH account in two minutes; every shift Glovo confirms is paid the same evening, free, net of the customer cash the courier holds, and sorted into tax, CNSS/AMO, savings and spending. The quarterly declaration is ready with the tax already set aside, and the 80k Guard prepares for the client's withholding months in advance.

> Concept prototype — not affiliated with Glovo. Banking APIs are mocked behind one adapter.

## Pitch demo (no server)

The courier app runs entirely in the browser by default: an in-page port of the money rules (`apps/courier/src/lib/engine.ts`) replaces the API, so the demo is a static page.

```bash
cd apps/courier && npm run build            # static export in out/
node scripts-package.mjs                     # out-hosted/ for hosts that reserve "_" paths
```

Screens 8–11 (income passport, Sofac advance, CIH risk console, CIH Mobile) are look-only for the pitch: the score is a transparent rules model, the console portfolio is synthetic.

## Run with the real backend (hackathon build)

Set `NEXT_PUBLIC_BACKEND=api` in `apps/courier/.env.local` to use the FastAPI backend below instead of the in-browser engine.

Requirements: Node 20+, Python 3.11+.

```bash
npm run setup      # once: Python venv + dependencies, npm workspaces
npm run dev        # API on :8000, courier app on :3000
```

Open **http://localhost:3000/?presenter=1** (the presenter panel can be toggled with the `P` key). API docs: http://localhost:8000/docs.

Everything runs offline on one laptop: the mock CIH bank runs in-process. Restarting the API resets the demo.

## Demo path (screens 1–7)

1. Glovo home: today's MAD 312, banner "Soyez payé ce soir avec Khlass".
2. Onboarding: CNIE photo, selfie, SMS code → CIH account ready → consent (law 09-08).
3. Split: tax 1% and CNSS automatic, savings slider (10%).
4. Get paid now: MAD 312 lands and sorts itself. Presenter "Shift with cash": earned 312, holding 200 → MAD 112.
5. Pots + weekly chart; pots always add up to the CIH balance.
6. Presenter "Simulate quarter end": declaration Q1 2027, turnover MAD 21,000, tax MAD 210 already set aside → confirm → pay on the official portal with the CIH card.
7. 80k Guard: crossing projected for 1 Dec 2027, reserve being set aside.

## Checks

```bash
npm test           # pytest + TypeScript typecheck (also the Claude Code Stop hook)
npm run e2e        # Playwright: full journey + Arabic RTL (npx playwright install chromium first)
```

## Layout

See `SPEC.md` (product and money rules), `CLAUDE.md` (commands and guardrails), `progress.md` (phase evidence).
