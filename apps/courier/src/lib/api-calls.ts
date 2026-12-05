/**
 * The calls behind each Story Mode beat (API drawer, key A). One file so it can feed docs/API_INTEGRATION_NOTE.md later.
 * Names follow config/cih_endpoints.json placeholders; every call is mocked in the demo (CIH_MODE=inprocess).
 */
export type Toolkit = "Wallet API" | "BaaS Pro & TPE API" | "Glovo → Connect webhook";
export type ApiCall = { method: "GET" | "POST"; path: string; toolkit: Toolkit; request: string[]; response: string[]; mocked: true };

const onboard: ApiCall[] = [
  { method: "POST", path: "/customers", toolkit: "BaaS Pro & TPE API", request: ['{ "cnie": "•••", "selfie_match": true,', '  "contract_signed": "sms_otp",', '  "consent": true }'], response: ['{ "customer_id": "CUS-4521",', '  "kyc": "verified" }'], mocked: true },
  { method: "POST", path: "/accounts", toolkit: "Wallet API", request: ['{ "customer_id": "CUS-4521",', '  "product": "prepaid_card",', '  "brand": "connect" }'], response: ['{ "account_id": "ACC-1",', '  "rib": "230 780 •••• 8082",', '  "card": "issued" }'], mocked: true },
];
const shift312: ApiCall[] = [
  { method: "POST", path: "/platform/shifts", toolkit: "Glovo → Connect webhook", request: ['{ "courier_id": "GLV-4521", "shift_id": "S-1",', '  "earnings": "312.00", "customer_cash_held": "0.00" }', '  // X-Glovo-Signature: HMAC-SHA256'], response: ['{ "advance": "312.00", "status": "available" }'], mocked: true },
  { method: "POST", path: "/transfers", toolkit: "Wallet API", request: ['{ "from": "CIH-ADVANCES", "to": "ACC-1",', '  "amount": "312.00", "ref": "S-1" }'], response: ['{ "transfer_id": "TRF-1", "status": "settled" }'], mocked: true },
];
const balance: ApiCall = { method: "GET", path: "/accounts/{id}/balance", toolkit: "Wallet API", request: ["GET /accounts/ACC-1/balance"], response: ['{ "balance": "312.00", "currency": "MAD" }', "// pots are a Connect ledger over one account"], mocked: true };

export const CALLS_BY_BEAT: Record<number, ApiCall[]> = {
  1: [],
  2: [],
  3: onboard,
  4: shift312,
  5: [balance],
  6: [
    { method: "POST", path: "/platform/shifts", toolkit: "Glovo → Connect webhook", request: ['{ "earnings": "312.00",', '  "customer_cash_held": "200.00" }'], response: ['{ "advance": "112.00" }', "// 312 − 200 = 112"], mocked: true },
    { method: "POST", path: "/transfers", toolkit: "Wallet API", request: ['{ "to": "ACC-1", "amount": "112.00" }'], response: ['{ "transfer_id": "TRF-2", "status": "settled" }'], mocked: true },
  ],
  7: [
    { method: "POST", path: "/card-payments", toolkit: "BaaS Pro & TPE API", request: ['{ "merchant": "Portail auto-entrepreneur",', '  "amount": "210.00", "card": "connect" }'], response: ['{ "payment_id": "PAY-1", "status": "approved" }'], mocked: true },
    { method: "GET", path: "/accounts/{id}/transactions", toolkit: "Wallet API", request: ["GET /accounts/ACC-1/transactions?q=Q1"], response: ['{ "items": 65, "turnover": "21000.00" }'], mocked: true },
  ],
  8: [
    { method: "POST", path: "/loans/offers", toolkit: "BaaS Pro & TPE API", request: ['{ "customer_id": "CUS-4521", "score": 827,', '  "purpose": "scooter_repair" }'], response: ['{ "offer_id": "OFF-1", "amount": "3000.00",', '  "repayment": "8% of each payout" }'], mocked: true },
    { method: "POST", path: "/loans/{id}/accept", toolkit: "BaaS Pro & TPE API", request: ['{ "offer_id": "OFF-1", "signature": "sms_otp" }'], response: ['{ "loan_id": "LOAN-1", "status": "active" }'], mocked: true },
    { method: "POST", path: "/payments", toolkit: "BaaS Pro & TPE API", request: ['{ "to": "partner_garage", "amount": "3000.00" }'], response: ['{ "payment_id": "PAY-2", "status": "settled" }'], mocked: true },
  ],
  9: [
    { method: "POST", path: "/platform/settlements", toolkit: "Glovo → Connect webhook", request: ['{ "week": "2027-W01", "advances": "…" }', "// weekly, automatic debit of Glovo"], response: ['{ "settled": true, "reserve": "100%" }'], mocked: true },
    balance,
  ],
  10: [{ ...balance, response: ['{ "balance": "35942.92", "currency": "MAD" }', "// same account, seen from CIH Mobile"] }],
};
