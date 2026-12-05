# Connect — API integration note

*Connect is a fintech startup, powered by CIH Bank & Lana Cash. It instructs; the CIH group moves the money. Connect never holds funds.*

All banking calls go through one interface, `CIHClient` (`services/api/integration/cih_client.py`), in integer centimes. Only `integration/cih_http.py` knows the wire format (decimal-string amounts, paths, `X-Api-Key`). **Endpoint names below are placeholders** matching `config/cih_endpoints.json`, to be replaced with CIH's real Wallet API and BaaS Pro & TPE API names once the toolkit is received. The call list that drives the demo's API drawer (key `A`) is `apps/courier/src/lib/api-calls.ts`.

## Calls used in the demo

| # | Beat | Call | Why | CIH toolkit | Request → response (abridged) |
|---|---|---|---|---|---|
| 1 | 3 Plugin | `POST /customers` | Open the customer after CNIE + selfie; the SMS code signs the contract (law 43-20) and consent (law 09-08) is recorded separately | BaaS Pro & TPE API (onboarding) | `{cnie, selfie_match, contract_signed:"sms_otp", consent}` → `{customer_id, kyc:"verified"}` |
| 2 | 3 Plugin | `POST /accounts` | Create the white-label prepaid card account, "powered by Lana Cash" | Wallet API | `{customer_id, product:"prepaid_card", brand:"connect"}` → `{account_id, rib, card:"issued"}` |
| 3 | 4, 6 End of shift | `POST /platform/shifts` *(Glovo → Connect)* | Glovo confirms the shift; Connect nets customer cash: advance = earnings − cash held (312 − 200 = 112) | Not CIH: Connect's own webhook, HMAC-SHA256 `X-Glovo-Signature`, idempotent on `shift_id` | `{courier_id, shift_id, earnings:"312.00", customer_cash_held:"0.00"}` → `{advance:"312.00"}` |
| 4 | 4, 6 | `POST /transfers` | CIH treasury advances the evening payout into the courier's wallet | Wallet API (transfers) | `{from:"CIH-ADVANCES", to:"ACC-1", amount:"312.00", ref}` → `{transfer_id, status:"settled"}` |
| 5 | 5, 10 | `GET /accounts/{id}/balance` | Show the balance; the four pots (tax, CNSS, savings, spend) are a Connect ledger over this one account | Wallet API | → `{balance, currency:"MAD"}` |
| 6 | 7 | `POST /card-payments` | Courier pays the declaration on the official portal with the Connect card (Connect never claims to pay the tax office directly) | BaaS Pro & TPE API (TPE) | `{merchant:"Portail auto-entrepreneur", amount:"210.00"}` → `{payment_id, status:"approved"}` |
| 7 | 7, 10 | `GET /accounts/{id}/transactions` | Verified payout history: feeds the declaration, the score and CIH Mobile | Wallet API | → `{items, turnover}` |
| 8 | 8 | `POST /loans/offers` | Sofac pre-approves an advance from the income score (827): MAD 3,000, repaid as 8% of each payout | BaaS Pro & TPE API (financing, Sofac) | `{customer_id, score, purpose}` → `{offer_id, amount:"3000.00"}` |
| 9 | 8 | `POST /loans/{id}/accept` | Courier accepts, signed by SMS code (separate credit contract) | BaaS Pro & TPE API | `{offer_id, signature}` → `{loan_id, status:"active"}` |
| 10 | 8 | `POST /payments` | Pay the partner garage directly, not the courier | BaaS Pro & TPE API | `{to:"partner_garage", amount:"3000.00"}` → `{payment_id, status:"settled"}` |
| 11 | 8 | `POST /loans/{id}/repayments` | 8% of each later payout, paused while the early warning is active | BaaS Pro & TPE API | `{loan_id, amount}` → `{outstanding}` |
| 12 | 9 | `POST /platform/settlements` *(weekly)* | Glovo repays CIH the week's advances by automatic debit; the reserve covers a miss | Connect webhook + CIH settlement account | `{week, advances}` → `{settled:true, reserve:"100%"}` |

Also implemented in the adapter, not shown in the demo: `POST /payment-requests` (QR tips via Lana Cash).

## How it is mocked

- `services/mock-cih` is a standalone FastAPI mock with an exported OpenAPI (`services/mock-cih/openapi.yaml`, `npm run openapi`).
- Default `CIH_MODE=inprocess`: the HTTP adapter talks to the mock through an in-memory transport, so the demo needs no network.
- The courier demo itself runs a TypeScript port of the same rules in the browser (`apps/courier/src/lib/engine.ts`), so `/story` works offline and gives the same numbers every run (312, 200 → 112, Q1 turnover 21,000, score 827, MAD 3,000). The score is a transparent rules model today.
- Privacy: no shift is accepted without consent; Glovo only sees `enrolled` and `last_payout_sent_on`.

## What changes with the real sandbox

1. Set `CIH_MODE=http`, `CIH_BASE_URL`, `CIH_API_KEY` (see `.env.example`).
2. Put CIH's real paths in `config/cih_endpoints.json`.
3. If payloads differ, edit `services/api/integration/cih_http.py` only; domain, use cases and screens do not change.
4. Replace the in-browser engine with the backend (`NEXT_PUBLIC_BACKEND=api`).

Open points to confirm with CIH: sub-accounts for pots (assumed none), treasury advance mechanics and cost (about MAD 0.13 per payout), Sofac decision API and e-signature of the credit contract, card limits.
