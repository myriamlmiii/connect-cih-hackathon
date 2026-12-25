# Contributing to Connect

Start with the [product specification](./SPEC.md). The prototype was built for the CIH Bank “Seamless Banking” hackathon, Track 2. Some internal components use the original Khlass name.

## Running the project

Run these commands from the repository root on Windows, macOS or Linux.

- First time: `npm run setup` (creates services/api/.venv, installs Python + npm deps)
- Run everything: `npm run dev` → courier http://localhost:3000/?presenter=1 · API docs http://localhost:8000/docs
- Backend tests: `npm run test:api`  (pytest, ~10 s)
- Run `npm test` before opening a pull request. It runs pytest and app type checks after setup. Check the output for skipped steps.
- E2E (screens 1–7): `npx playwright install chromium` once, then `npm run e2e` (set CHROME_PATH to use a local Chrome)
- Standalone mock CIH: `cd services/mock-cih && ../api/.venv/bin/python -m uvicorn mock_cih.app:app --port 8100`
- Re-export mock OpenAPI: `npm run openapi`

## Architecture rules (do not break)
- Money is **int centimes** in the backend. Never floats. Wire format to CIH = decimal strings (only in `integration/cih_http.py`).
- Rates/thresholds live in `config/rules.json` (bps). Never hard-code 1%, 2%, 80,000, 30%, 8%.
- Every banking call goes through `CIHClient` (`integration/cih_client.py`). Swapping to CIH's sandbox = `CIH_MODE=http` + `config/cih_endpoints.json` + `cih_http.py` only.
- Layers: `domain/` pure (no I/O) → `usecases/` orchestrate → `api/` routes only. `simulator/` is the fake Glovo backend, demo-only.
- Split waterfall order: tax → CNSS → repayment → 80k reserve → savings → spend. Parts must sum to the advance (tested with Hypothesis).
- Privacy: no shift accepted without consent; Glovo sees only `enrolled` + `last_payout_sent_on`; wallet routes need `X-Khlass-Session`.
- 80k Guard copy must **provision and comply**; never suggest avoiding tax or splitting clients.
- Never call Khlass Daba "factoring". Say "platform-confirmed earnings advance". Same-day pay is free: show no fee.
- UI strings only in `apps/courier/src/i18n/{ary,ar,en}.json` (Moroccan Darija default, Arabic script; ary and ar are RTL). Partner branding only in `src/config/partner.ts`.
- The Glovo shell must always show "Concept prototype — not affiliated with Glovo".

## Pitch-demo mode (current default)
- `apps/courier` is a static single-page app: `src/lib/engine.ts` ports the backend rules (keep it in sync with `services/api/domain`), `src/lib/nav.tsx` is an in-memory router, screens live in `src/screens/`.
- `src/config/rules.json` is a copy of `config/rules.json`: update both.
- `NEXT_PUBLIC_BACKEND=api` switches the app back to the FastAPI backend.

## Gotchas
- API restart = demo reset (the in-process mock bank is in memory). Reset button does the same.
- Demo clock starts Mon 4 Jan 2027; quarter-end fast-forward forces Q1 turnover to exactly MAD 21,000 (`DEMO_Q1_TURNOVER_CENTIMES`).
- `fastapi.testclient` powers the in-process mock; its httpx deprecation warning is filtered in pytest.ini.
- If the courier app shows a blank phone after a rebuild, an old `next-server` is still running on :3000; kill it.
- Commit only placeholder values in `.env.example`. Keep local environment files, private keys and secret directories out of version control.
