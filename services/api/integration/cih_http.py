"""HTTP adapter for the CIH APIs. The ONLY file that knows CIH's wire format.

To move to CIH's real sandbox: set CIH_MODE=http, CIH_BASE_URL, CIH_API_KEY, put the real paths in
config/cih_endpoints.json, and adapt the payload mapping below if their schemas differ.
"""
from __future__ import annotations

import json
from datetime import date
from pathlib import Path

import httpx

from domain.money import Centimes, parse_mad, to_mad_str

from .cih_client import Account, CIHError, Customer, Executed, Loan, PaymentRequest, Transaction

ENDPOINTS_PATH = Path(__file__).resolve().parents[3] / "config" / "cih_endpoints.json"

# Institutional accounts (placeholders; CIH provides the real ones)
ADVANCES_ACCOUNT = "ACC-CIH-KHLASS-ADVANCES"
PLATFORM_SETTLEMENT_ACCOUNT = "ACC-GLOVO-MA-SETTLEMENT"
LENDER_ACCOUNT = "ACC-SOFAC-CREDIZ"


def _load_endpoints(path: Path = ENDPOINTS_PATH) -> dict[str, tuple[str, str]]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    out: dict[str, tuple[str, str]] = {}
    for name, spec in raw.items():
        if name.startswith("_"):
            continue
        method, route = spec.split(" ", 1)
        out[name] = (method.upper(), route)
    return out


def _amt(c: Centimes) -> dict:
    return {"value": to_mad_str(c), "currency": "MAD"}


def _loan(d: dict) -> Loan:
    return Loan(loan_id=d["loan_id"], status=d["status"], amount=parse_mad(d["amount"]["value"]),
                fee=parse_mad(d["fee"]["value"]), total_to_repay=parse_mad(d["total_to_repay"]["value"]),
                outstanding=parse_mad(d["outstanding"]["value"]))


class HttpCIHClient:
    def __init__(self, http: httpx.Client, api_key: str, endpoints: dict[str, tuple[str, str]] | None = None):
        self._http = http
        self._api_key = api_key
        self._ep = endpoints or _load_endpoints()

    # ------------------------------------------------------------ plumbing
    def _call(self, name: str, *, path_params: dict | None = None, json_body: dict | None = None,
              params: dict | None = None, idempotency_key: str | None = None) -> dict:
        method, route = self._ep[name]
        url = route.format(**(path_params or {}))
        headers = {"X-Api-Key": self._api_key}
        if idempotency_key:
            headers["Idempotency-Key"] = idempotency_key
        try:
            r = self._http.request(method, url, json=json_body, params=params, headers=headers)
        except httpx.HTTPError as exc:
            raise CIHError("TRANSPORT", str(exc)) from exc
        if r.status_code >= 400:
            try:
                detail = r.json().get("detail", {})
            except ValueError:
                detail = {}
            if isinstance(detail, dict):
                raise CIHError(detail.get("code", "HTTP_ERROR"), detail.get("message", r.text), r.status_code)
            raise CIHError("HTTP_ERROR", str(detail), r.status_code)
        return r.json()

    # ------------------------------------------------------------ institutional accounts
    @property
    def advances_account_id(self) -> str:
        return ADVANCES_ACCOUNT

    @property
    def platform_settlement_account_id(self) -> str:
        return PLATFORM_SETTLEMENT_ACCOUNT

    @property
    def lender_account_id(self) -> str:
        return LENDER_ACCOUNT

    # ------------------------------------------------------------ onboarding
    def create_customer(self, *, first_name, last_name, national_id, phone, kyc_evidence) -> Customer:
        d = self._call("create_customer", json_body={"first_name": first_name, "last_name": last_name,
                                                     "national_id": national_id, "phone": phone,
                                                     "kyc_evidence": kyc_evidence},
                       idempotency_key=f"customer:{national_id}")
        return Customer(customer_id=d["customer_id"], kyc_status=d["kyc_status"])

    def create_account(self, *, customer_id, product="compte_khlass") -> Account:
        d = self._call("create_account", json_body={"customer_id": customer_id, "product": product},
                       idempotency_key=f"account:{customer_id}:{product}")
        return Account(account_id=d["account_id"], rib=d["rib"])

    # ------------------------------------------------------------ accounts
    def get_balance(self, account_id) -> Centimes:
        d = self._call("get_balance", path_params={"account_id": account_id})
        return parse_mad(d["available"]["value"])

    def list_transactions(self, account_id, limit=50) -> list[Transaction]:
        d = self._call("list_transactions", path_params={"account_id": account_id}, params={"limit": limit})
        out = []
        for t in d["transactions"]:
            c = parse_mad(t["amount"]["value"])
            out.append(Transaction(transaction_id=t["transaction_id"], booking_date=date.fromisoformat(t["booking_date"]),
                                   amount=c if t["direction"] == "credit" else -c, counterparty=t["counterparty"],
                                   reference=t["reference"], channel=t["channel"]))
        return out

    # ------------------------------------------------------------ payments
    def transfer(self, *, debit_account_id, credit_account_id, amount, reference, value_date, idempotency_key) -> Executed:
        d = self._call("transfer", json_body={"debit_account_id": debit_account_id, "credit_account_id": credit_account_id,
                                              "amount": _amt(amount), "reference": reference,
                                              "value_date": value_date.isoformat()},
                       idempotency_key=idempotency_key)
        return Executed(id=d["transfer_id"], value_date=date.fromisoformat(d["value_date"]))

    def card_payment(self, *, account_id, merchant_name, mcc, amount, reference, value_date, idempotency_key) -> Executed:
        d = self._call("card_payment", json_body={"account_id": account_id, "merchant": {"name": merchant_name, "mcc": mcc},
                                                  "amount": _amt(amount), "reference": reference,
                                                  "value_date": value_date.isoformat()},
                       idempotency_key=idempotency_key)
        return Executed(id=d["payment_id"], value_date=date.fromisoformat(d["value_date"]))

    def payment_request(self, *, account_id, label, amount=None) -> PaymentRequest:
        body = {"account_id": account_id, "label": label}
        if amount is not None:
            body["amount"] = _amt(amount)
        d = self._call("payment_request", json_body=body)
        return PaymentRequest(request_id=d["request_id"], qr_payload=d["qr_payload"])

    def merchant_payment(self, *, debit_account_id, merchant_name, amount, reference, value_date, idempotency_key) -> Executed:
        d = self._call("merchant_payment", json_body={"debit_account_id": debit_account_id, "merchant": {"name": merchant_name},
                                                      "amount": _amt(amount), "reference": reference,
                                                      "value_date": value_date.isoformat()},
                       idempotency_key=idempotency_key)
        return Executed(id=d["payment_id"], value_date=date.fromisoformat(d["value_date"]))

    # ------------------------------------------------------------ credit
    def loan_offer(self, *, customer_id, account_id, amount, purpose, fee_rate_bps, repayment_share_bps) -> Loan:
        return _loan(self._call("loan_offer", json_body={"customer_id": customer_id, "account_id": account_id,
                                                         "amount": _amt(amount), "purpose": purpose,
                                                         "fee_rate_bps": fee_rate_bps,
                                                         "repayment_share_bps": repayment_share_bps}))

    def loan_accept(self, loan_id) -> Loan:
        return _loan(self._call("loan_accept", path_params={"loan_id": loan_id}))

    def loan_repayment(self, *, loan_id, debit_account_id, amount, reference, value_date, idempotency_key) -> Loan:
        return _loan(self._call("loan_repayment", path_params={"loan_id": loan_id},
                                json_body={"debit_account_id": debit_account_id, "amount": _amt(amount),
                                           "reference": reference, "value_date": value_date.isoformat()},
                                idempotency_key=idempotency_key))
