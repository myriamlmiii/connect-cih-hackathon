# Khlass — prototype specification

Source of truth for the build. Derived from the team brief and the Khlass concept PDFs. Where the brief was silent, the decision is recorded here under **Resolved defaults**. Anything marked *assumption* must be confirmed before the pitch.

## 1. Goal and jury criteria

A working, polished, demo-ready prototype for CIH Bank's "Seamless Banking" hackathon, Track 2 (micro-businesses, freelancers, self-employed). Deliverables due **Sunday 6 December 2026, 12:00**: GitHub repo, mockups, API integration note, live demo in a 3-minute pitch.

Jury criteria: a real problem, a clear target user, a coherent journey, a working prototype (mocked APIs accepted). **Relevance beats complexity**: the core journey must be flawless before anything else is built.

## 2. Product in one paragraph

Khlass makes CIH Bank the payout layer for Morocco's platform workers, starting with Glovo couriers registered as auto-entrepreneurs. A Khlass tab inside the courier app opens a CIH account in about two minutes. After each shift Glovo confirms the earnings by API and CIH advances them the same evening (**Khlass Daba**, free for the courier), net of any customer cash the courier is holding. Every payout is split automatically into pots (tax, CNSS/AMO, savings, spend). At quarter end the auto-entrepreneur declaration is pre-filled, and the **80k Guard** warns before turnover from one client passes MAD 80,000. After about three months of verified payouts, an explainable **income score** unlocks a small **advance** from Sofac, paid straight to a partner garage and repaid as 8% of each future payout. A CIH risk console shows the bank side.

## 3. Partner platform and branding

- Partner platform: **Glovo** (largest quick-commerce platform in Morocco, works only with auto-entrepreneur couriers, already partners with banks on the customer side; nobody serves the courier side).
- The Glovo shell shows the text **"Concept prototype — not affiliated with Glovo"** at all times, in every language.
- Logos: CIH Bank, Lana Cash, Sofac (provided by the team, in `assets/brand/`). The Glovo logo is used when a file is dropped at `assets/brand/glovo.svg` or `glovo.png`; until then the UI renders the word "Glovo" as plain text. Partner name, colours and logo path live in one config (`apps/courier/src/config/partner.ts`).
- Brand colours sampled from the CIH logo: orange `#E9500D`, blue `#00A1E5`, ink `#1D1D1B`. Glovo shell: yellow `#FFC244`, green `#00A082`.

## 4. Persona and demo timeline

**Youssef**, 24, scooter courier in Casablanca on Glovo, auto-entrepreneur (services, 1% tax on turnover), about MAD 7,000/month (about 22 shifts), sometimes holds customer cash from cash-on-delivery orders, refused a bank loan (banks require 24 months of activity). Glovo courier id `GLV-4521`.

The demo clock starts on **Monday 4 January 2027** (first day of Q1 2027) so the quarter, the 80k projection and the "3 months" step line up.

| Step | Demo date | What happens | Key numbers |
| --- | --- | --- | --- |
| 1 | Mon 4 Jan | Glovo home, banner "Get paid today with Khlass" | Glovo shows today's earnings: MAD 312 |
| 2 | Mon 4 Jan | Onboarding: CIN photo, selfie, OTP, account ready, consent | Account opened through `POST /customers`, `POST /accounts` |
| 3 | Mon 4 Jan | Split: tax and CNSS automatic, savings slider | Savings default 10% |
| 4a | Mon 4 Jan | Shift confirmed by Glovo, tap **Get paid now** | Earned 312, cash 0, advance 312 |
| 4b | Tue 5 Jan | Presenter "Shift with cash" | Earned 312, cash 200, advance 112 |
| 5 | — | Pots dashboard + weekly chart | Pots sum to the CIH account balance |
| 6 | Wed 31 Mar | Presenter "Simulate quarter end" | Q1 turnover **MAD 21,000**, tax **MAD 210**, already in the tax pot |
| 7 | Wed 31 Mar | 80k Guard card | Projected 2027 turnover MAD 87,379; crossing on 1 Dec 2027; MAD 2,139.99 to set aside before then |
| 8–11 | Wed 30 Jun | Phase 2: passport, advance, risk console, CIH Mobile | 26 weeks of history ("Paid on 24 of the last 26 weeks") |

## 5. Money rules (domain)

All amounts are **integer centimes** (`int`), currency MAD. No floats anywhere in the backend. Rates are **basis points** (bps; 100 bps = 1%). All rates and thresholds come from `config/rules.json`.

### 5.1 Netting (Khlass Daba)

```
advance  = earnings − customer_cash_held − withholding_at_source
if advance < 0: advance = 0 and owed_to_platform = −advance
```

`withholding_at_source` is 0 until the courier's calendar-year turnover with this client passes the threshold (see 5.4). If advance is 0, the courier sees "You owe the platform MAD X — hand it back the usual way". Khlass never collects the platform's cash.

### 5.2 Smart Split (waterfall applied to each advance)

Applied in this order, each step capped at what is left:

1. **Tax pot**: cumulative method. Target = `floor(lifetime_turnover_subject_to_tax × tax_rate)`; reserve `target − already_reserved`. Turnover is the confirmed earnings (not the advance), so a cash-heavy day still accrues its tax, caught up on the next payout. This guarantees the pot equals the tax due to the centime at quarter end.
2. **CNSS/AMO pot**: same cumulative method. Mode `percent` (default, rate is a placeholder until the official scale is confirmed) or `fixed_monthly` (a monthly amount reserved progressively).
3. **Advance repayment** (Phase 2): `floor(advance × repayment_bps)`, capped at the outstanding balance; paused while an early warning is active.
4. **80k reserve**: see 5.4.
5. **Savings**: `floor(remaining × savings_bps)` (the slider is "% of what's left after tax and CNSS").
6. **Spend**: everything left. Invariant: allocations always sum exactly to the advance.

### 5.3 Declaration

Quarterly. `turnover_q` = sum of confirmed earnings in the quarter; `tax_due = floor(turnover_subject_to_tax_q × tax_rate)`; earnings already withheld at source by the client are excluded from the 1% base (*assumption*: the 30% withholding is liberatory). Flow: draft → confirm → pay on the official auto-entrepreneur portal with the CIH card (mocked as `POST /card-payments`, merchant "Portail auto-entrepreneur — Barid Al-Maghrib"). Paying debits the tax pot. Khlass never claims to pay the tax office directly.

### 5.4 80k Guard

- Threshold MAD 80,000 per client per calendar year (services), rate 30% (*assumption*: withheld at source by the client). Both are settings (the 2027 finance bill may change them).
- Projection starts after `guard_min_days` (56 days) of history: `daily_rate = ytd_turnover / days_elapsed`; projected annual = `daily_rate × days_in_year`; crossing date = first day the projection reaches the threshold.
- If projected annual > threshold: `reserve_target = floor(projected_excess × (withholding_rate − tax_rate))`. This is the income the courier will no longer receive after the crossing. Khlass sets it aside progressively, pro rata to remaining expected turnover, so December payouts don't suddenly drop.
- Wording always **provisions and complies**: it warns, sets money aside, and tells the courier what the client will withhold. It never suggests splitting clients or under-declaring.

### 5.5 Rounding

Every allocation uses floor on centimes; the remainder goes to spend. Tests assert the sum invariant on thousands of generated cases.

## 6. Architecture

```
khlass/
  apps/courier      Next.js 15 (App Router) + TS + Tailwind 4 + shadcn-style components + Framer Motion
  apps/console      Next.js: CIH Risk Console + Platform Console (Phase 2)
  services/api      FastAPI + Pydantic + SQLModel (SQLite): the Khlass backend
    domain/         pure business logic (no I/O)
    scoring/        features, model, SHAP reasons (Phase 2)
    integration/    cih_client (interface) + cih_http (adapter) + mock_cih (in-process wiring) + platform webhook security
    usecases/       orchestration: domain + store + cih_client
    store/          SQLModel tables and session
    api/            HTTP routes only
  services/mock-cih standalone FastAPI mock of the CIH APIs, openapi.yaml exported from it
  data/generator    synthetic courier histories (Phase 2)
  config/           rules.json (rates, thresholds), cih_endpoints.json (placeholder endpoint names)
```

### 6.1 CIH integration (one-file swap)

- `integration/cih_client.py`: the `CIHClient` protocol and typed results, in centimes.
- `integration/cih_http.py`: the only file that knows CIH's wire format (decimal-string amounts, paths from `config/cih_endpoints.json`, auth header).
- Modes (`CIH_MODE`): `inprocess` (default; the HTTP adapter talks to the mock app through an in-memory transport, so the demo needs no network and no second process), `http` (any base URL: the standalone mock on port 8100, or CIH's sandbox).
- Moving to CIH's sandbox: set `CIH_MODE=http`, `CIH_BASE_URL`, `CIH_API_KEY`, update the endpoint names in `config/cih_endpoints.json`; if their payloads differ, only `cih_http.py` changes.

### 6.2 Mock CIH API (placeholder names)

| Step | Endpoint |
| --- | --- |
| Onboarding | `POST /customers`, `POST /accounts` |
| Khlass Daba payout | `POST /transfers` (from the CIH advances account to the courier account) |
| Pots | virtual pots as a Khlass ledger over one account (no sub-accounts assumed) |
| Dashboard | `GET /accounts/{id}/balance`, `GET /accounts/{id}/transactions` |
| Tips by QR (Lana Cash) | `POST /payment-requests` |
| Card payment (tax on portal, fuel) | `POST /card-payments` |
| Advance (Sofac) | `POST /loans/offers`, `POST /loans/{id}/accept`, `POST /payments` (to the garage) |

### 6.3 Platform side

- `POST /platform/shifts` webhook: `{courier_id, shift_id, earnings, customer_cash_held, withholding?, timestamp}` in decimal-string MAD; HMAC-SHA256 signature header `X-Glovo-Signature` (secret from `.env`; a demo default is used when unset). Idempotent on `shift_id`. Computes netting and creates an available payout.
- `POST /payouts/{id}/claim` (courier taps **Get paid now**): split, `cih_client.transfer`, ledger entries, payout marked sent.
- `POST /platform/settlements` (weekly): the platform repays CIH the advances of the week.
- `GET /platform/couriers/{id}/khlass-status`: what Glovo is allowed to see: `enrolled` and `last_payout_sent_on` only.

### 6.4 Privacy

- Consent screen (law 09-08, CNDP) before any earnings are shared with CIH. No shift is accepted for a courier without consent.
- Glovo sees only "enrolled" and "payout sent". Balances are visible only inside the Khlass widget after a mock PIN/biometric step; wallet endpoints require the session token returned by `POST /couriers/{id}/unlock`.

## 7. Courier app

- Phone frame on a neutral stage, sized for a projector. Hidden presenter panel at `?presenter=1`.
- Routes: `/` (Glovo home), `/khlass/welcome`, `/khlass/onboarding/{id,selfie,otp,ready,consent}`, `/khlass/split`, `/khlass` (wallet: shift card + pots + chart), `/khlass/payout/[id]` (receipt), `/khlass/declaration`, `/khlass/guard`, `/cih` (Phase 2 mirror).
- Languages: Moroccan Darija (default, Arabic script, RTL), Arabic (RTL), English; all strings in `src/i18n/*.json`.
- Signature element: the **split bar**: every payout is drawn as one bar divided into tax, CNSS, savings and spend, repeated on the setup screen, the receipt and the dashboard.
- Typeface: Rubik (Latin + Arabic in one family), tabular figures for amounts. One accent colour (CIH orange) inside Khlass.
- Presenter actions (Phase 1): Reset demo, Next shift, Shift with cash, Simulate quarter end. (Phase 2 adds Simulate 3 months, Slow month.)
- Deterministic: seeded data, reset button, works fully offline on one laptop.

## 8. Phase plan and gates

| Phase | Scope | Gate |
| --- | --- | --- |
| 0 | Specification, scaffold and contributor guide | Run the project and verify it with `npm test` |
| 1 | Domain + tests, mock CIH + client, webhook, screens 1–7, presenter | pytest green, typecheck green, Playwright e2e of screens 1–7 |
| 2 | Generator, scoring + SHAP reasons, passport, advance + repayment, consoles, CIH Mobile | Repayment math tests, reasons rendered, e2e 8–11 |
| 3 | Polish, RTL check, reset, deploy (Vercel + Render), Docker | Live links work |
| 4 | API note, architecture doc, demo script, README, video checklist | Docs exist |

## 9. Resolved defaults (brief was silent)

1. Tax accrues on confirmed earnings, not on the cash-netted advance; shortfalls catch up automatically (cumulative method).
2. Repayment is 8% of the amount actually advanced that day.
3. Savings % applies to what is left after tax, CNSS and repayment.
4. Netting also subtracts the client's 30% withholding once the 80k threshold is passed.
5. CNSS default is a placeholder percentage (2%) clearly labelled provisional in the UI.
6. Demo calendar starts Mon 4 Jan 2027; about 22 shifts per month; Q1 total generated to exactly MAD 21,000.
7. Early warning (Phase 2): average weekly income of the last 3 weeks ≥ 40% below the 8 weeks before.

## 10. Assumptions to confirm before the pitch

- Official CNSS/AMO contribution scale for auto-entrepreneurs.
- The 30% beyond MAD 80,000 is withheld at source by the client and is liberatory.
- Real CIH API toolkit endpoint names (replace `config/cih_endpoints.json`).
- Courier interview figures (pay frequency, earnings, what happens to customer cash).
