"""Mock of CIH Bank's digital banking APIs for the Khlass prototype.

Endpoint names are placeholders until CIH's API toolkit is received. The wire format mimics a typical
banking API: amounts are decimal strings with a currency, ids are opaque strings, writes accept an
Idempotency-Key header. State is in memory and deterministic (reset with POST /_admin/reset).

Run standalone:  uvicorn mock_cih.app:app --port 8100   (OpenAPI UI at /docs)
"""
from __future__ import annotations

import threading
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from decimal import Decimal, InvalidOperation
from typing import Literal

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from pydantic import BaseModel, Field, field_validator

CURRENCY = "MAD"
CIH_BANK_CODE = "230"  # CIH Bank code in Moroccan RIBs
ADVANCES_ACCOUNT = "ACC-CIH-KHLASS-ADVANCES"
GLOVO_ACCOUNT = "ACC-GLOVO-MA-SETTLEMENT"
SOFAC_ACCOUNT = "ACC-SOFAC-CREDIZ"


# ---------------------------------------------------------------- wire models

class Amount(BaseModel):
    value: str = Field(examples=["312.00"], description="Decimal string, 2 decimals max")
    currency: Literal["MAD"] = "MAD"

    @field_validator("value")
    @classmethod
    def _decimal(cls, v: str) -> str:
        try:
            d = Decimal(v)
        except InvalidOperation as exc:
            raise ValueError("value must be a decimal string") from exc
        if not d.is_finite() or d < 0 or d != d.quantize(Decimal("0.01")):
            raise ValueError("value must be a non-negative amount with at most 2 decimals")
        return f"{d.quantize(Decimal('0.01'))}"


def _cents(a: Amount) -> int:
    return int(Decimal(a.value) * 100)


def _amount(cents: int) -> Amount:
    sign = "-" if cents < 0 else ""
    c = abs(cents)
    return Amount.model_construct(value=f"{sign}{c // 100}.{c % 100:02d}", currency=CURRENCY)


class CustomerIn(BaseModel):
    first_name: str
    last_name: str
    national_id: str = Field(description="CNIE number")
    phone: str
    kyc_evidence: dict = Field(default_factory=dict, description="References to the CNIE photo, selfie and OTP check")


class CustomerOut(BaseModel):
    customer_id: str
    kyc_status: Literal["verified", "pending", "rejected"]
    created_at: datetime


class AccountIn(BaseModel):
    customer_id: str
    product: str = "compte_khlass"


class AccountOut(BaseModel):
    account_id: str
    customer_id: str
    rib: str
    product: str
    status: Literal["active", "blocked"]


class BalanceOut(BaseModel):
    account_id: str
    available: Amount
    booked: Amount
    as_of: datetime


class TransactionOut(BaseModel):
    transaction_id: str
    booking_date: date
    amount: Amount
    direction: Literal["credit", "debit"]
    counterparty: str
    reference: str
    channel: str


class TransactionList(BaseModel):
    account_id: str
    transactions: list[TransactionOut]


class TransferIn(BaseModel):
    debit_account_id: str
    credit_account_id: str
    amount: Amount
    reference: str
    value_date: date | None = None


class TransferOut(BaseModel):
    transfer_id: str
    status: Literal["executed", "rejected"]
    scheme: Literal["instant", "internal"]
    executed_at: datetime
    value_date: date


class Merchant(BaseModel):
    name: str
    mcc: str = Field(default="9311", description="Merchant category code")
    account_id: str | None = None


class CardPaymentIn(BaseModel):
    account_id: str
    merchant: Merchant
    amount: Amount
    reference: str = ""
    value_date: date | None = None


class PaymentOut(BaseModel):
    payment_id: str
    status: Literal["executed", "rejected"]
    executed_at: datetime
    value_date: date


class PaymentRequestIn(BaseModel):
    account_id: str
    label: str
    amount: Amount | None = None


class PaymentRequestOut(BaseModel):
    request_id: str
    qr_payload: str
    network: str = "Lana Cash"
    expires_at: datetime


class LoanOfferIn(BaseModel):
    customer_id: str
    account_id: str
    amount: Amount
    purpose: str
    fee_rate_bps: int = Field(ge=0, le=5000)
    repayment_share_bps: int = Field(ge=0, le=10000)


class LoanOut(BaseModel):
    loan_id: str
    lender: str = "Sofac (CREDIZ)"
    status: Literal["offered", "active", "repaid"]
    amount: Amount
    fee: Amount
    total_to_repay: Amount
    outstanding: Amount
    purpose: str
    repayment_share_bps: int


class MerchantPaymentIn(BaseModel):
    debit_account_id: str
    merchant: Merchant
    amount: Amount
    reference: str
    value_date: date | None = None


# ---------------------------------------------------------------- state

@dataclass
class _Tx:
    transaction_id: str
    account_id: str
    booking_date: date
    cents: int
    counterparty: str
    reference: str
    channel: str


@dataclass
class _State:
    seq: int = 0
    customers: dict[str, dict] = field(default_factory=dict)
    accounts: dict[str, dict] = field(default_factory=dict)
    transactions: list[_Tx] = field(default_factory=list)
    loans: dict[str, dict] = field(default_factory=dict)
    payment_requests: dict[str, dict] = field(default_factory=dict)
    idempotency: dict[str, dict] = field(default_factory=dict)


_lock = threading.RLock()
_state = _State()
_DEFAULT_CLOCK = datetime(2027, 1, 4, 20, 0, 0)


def _seed() -> None:
    global _state
    _state = _State()
    for acc_id, owner in ((ADVANCES_ACCOUNT, "CIH Bank — Khlass advances"),
                          (GLOVO_ACCOUNT, "Glovo Maroc — settlement"),
                          (SOFAC_ACCOUNT, "Sofac — CREDIZ disbursements")):
        _state.accounts[acc_id] = {"account_id": acc_id, "customer_id": "INTERNAL", "rib": _rib(acc_id),
                                   "product": "internal", "status": "active", "owner": owner, "overdraft": True}


def _next(prefix: str) -> str:
    _state.seq += 1
    return f"{prefix}-{_state.seq:06d}"


def _rib(seed: str) -> str:
    digits = "".join(str(ord(c) % 10) for c in seed)[:16].rjust(16, "0")
    body = f"{CIH_BANK_CODE}780{digits}"
    key = 97 - (int(body) * 100 % 97)
    return f"{body}{key:02d}"


def _balance(account_id: str) -> int:
    return sum(t.cents for t in _state.transactions if t.account_id == account_id)


def _account(account_id: str) -> dict:
    acc = _state.accounts.get(account_id)
    if not acc:
        raise HTTPException(404, detail={"code": "ACCOUNT_NOT_FOUND", "message": f"Unknown account {account_id}"})
    return acc


def _now(value_date: date | None) -> tuple[datetime, date]:
    vd = value_date or _DEFAULT_CLOCK.date()
    return datetime.combine(vd, _DEFAULT_CLOCK.time()), vd


def _book(debit: str, credit: str, cents: int, reference: str, channel: str, vd: date) -> None:
    d_acc, c_acc = _account(debit), _account(credit)
    if cents <= 0:
        raise HTTPException(422, detail={"code": "INVALID_AMOUNT", "message": "Amount must be positive"})
    if not d_acc.get("overdraft") and _balance(debit) < cents:
        raise HTTPException(422, detail={"code": "INSUFFICIENT_FUNDS", "message": "Insufficient available balance"})
    _state.transactions.append(_Tx(_next("TX"), debit, vd, -cents, c_acc.get("owner") or c_acc["account_id"], reference, channel))
    _state.transactions.append(_Tx(_next("TX"), credit, vd, cents, d_acc.get("owner") or d_acc["account_id"], reference, channel))


def _idempotent(key: str | None, route: str, compute):
    if not key:
        return compute()
    cache_key = f"{route}:{key}"
    if cache_key in _state.idempotency:
        return _state.idempotency[cache_key]
    result = compute()
    _state.idempotency[cache_key] = result
    return result


def require_api_key(x_api_key: str | None = Header(default=None)) -> None:
    if not x_api_key:
        raise HTTPException(401, detail={"code": "UNAUTHORIZED", "message": "Missing X-Api-Key header"})


_seed()

app = FastAPI(
    title="CIH Bank API — mock for Khlass",
    version="0.1.0",
    description="Placeholder endpoints mirroring the capabilities Khlass needs. Replace names with CIH's toolkit.",
    dependencies=[Depends(require_api_key)],
)


@app.post("/customers", response_model=CustomerOut, status_code=201, tags=["Onboarding"])
def create_customer(body: CustomerIn, idempotency_key: str | None = Header(default=None)):
    with _lock:
        def go():
            existing = next((c for c in _state.customers.values() if c["national_id"] == body.national_id), None)
            if existing:
                return existing["out"]
            cid = _next("CUS")
            out = CustomerOut(customer_id=cid, kyc_status="verified", created_at=_DEFAULT_CLOCK)
            _state.customers[cid] = {"national_id": body.national_id, "data": body.model_dump(), "out": out}
            return out
        return _idempotent(idempotency_key, "customers", go)


@app.post("/accounts", response_model=AccountOut, status_code=201, tags=["Onboarding"])
def create_account(body: AccountIn, idempotency_key: str | None = Header(default=None)):
    with _lock:
        if body.customer_id not in _state.customers:
            raise HTTPException(404, detail={"code": "CUSTOMER_NOT_FOUND", "message": body.customer_id})

        def go():
            existing = next((a for a in _state.accounts.values() if a["customer_id"] == body.customer_id and a["product"] == body.product), None)
            if existing:
                return AccountOut(**{k: existing[k] for k in AccountOut.model_fields})
            aid = _next("ACC")
            acc = {"account_id": aid, "customer_id": body.customer_id, "rib": _rib(aid), "product": body.product,
                   "status": "active", "overdraft": False,
                   "owner": " ".join([_state.customers[body.customer_id]["data"]["first_name"],
                                      _state.customers[body.customer_id]["data"]["last_name"]])}
            _state.accounts[aid] = acc
            return AccountOut(**{k: acc[k] for k in AccountOut.model_fields})
        return _idempotent(idempotency_key, "accounts", go)


@app.get("/accounts/{account_id}/balance", response_model=BalanceOut, tags=["Accounts"])
def get_balance(account_id: str):
    with _lock:
        _account(account_id)
        b = _balance(account_id)
        return BalanceOut(account_id=account_id, available=_amount(b), booked=_amount(b), as_of=_DEFAULT_CLOCK)


@app.get("/accounts/{account_id}/transactions", response_model=TransactionList, tags=["Accounts"])
def list_transactions(account_id: str, limit: int = 50):
    with _lock:
        _account(account_id)
        txs = [t for t in _state.transactions if t.account_id == account_id][-limit:][::-1]
        return TransactionList(account_id=account_id, transactions=[
            TransactionOut(transaction_id=t.transaction_id, booking_date=t.booking_date, amount=_amount(abs(t.cents)),
                           direction="credit" if t.cents > 0 else "debit", counterparty=t.counterparty,
                           reference=t.reference, channel=t.channel) for t in txs])


@app.post("/transfers", response_model=TransferOut, status_code=201, tags=["Payments"])
def create_transfer(body: TransferIn, idempotency_key: str | None = Header(default=None)):
    with _lock:
        def go():
            at, vd = _now(body.value_date)
            _book(body.debit_account_id, body.credit_account_id, _cents(body.amount), body.reference, "instant_transfer", vd)
            internal = _state.accounts[body.debit_account_id].get("customer_id") == "INTERNAL"
            return TransferOut(transfer_id=_next("TRF"), status="executed", scheme="internal" if internal else "instant",
                               executed_at=at, value_date=vd)
        return _idempotent(idempotency_key, "transfers", go)


def _merchant_account(m: Merchant) -> str:
    if m.account_id and m.account_id in _state.accounts:
        return m.account_id
    acc_id = "ACC-MERCHANT-" + "".join(ch for ch in m.name.upper() if ch.isalnum())[:24]
    if acc_id not in _state.accounts:
        _state.accounts[acc_id] = {"account_id": acc_id, "customer_id": "MERCHANT", "rib": _rib(acc_id),
                                   "product": "merchant", "status": "active", "owner": m.name, "overdraft": False}
    return acc_id


@app.post("/card-payments", response_model=PaymentOut, status_code=201, tags=["Payments"])
def card_payment(body: CardPaymentIn, idempotency_key: str | None = Header(default=None)):
    with _lock:
        def go():
            at, vd = _now(body.value_date)
            _book(body.account_id, _merchant_account(body.merchant), _cents(body.amount),
                  body.reference or body.merchant.name, "card", vd)
            return PaymentOut(payment_id=_next("CRD"), status="executed", executed_at=at, value_date=vd)
        return _idempotent(idempotency_key, "card-payments", go)


@app.post("/payment-requests", response_model=PaymentRequestOut, status_code=201, tags=["Lana Cash"])
def create_payment_request(body: PaymentRequestIn):
    with _lock:
        _account(body.account_id)
        rid = _next("PRQ")
        amount = f";AMT={body.amount.value}" if body.amount else ""
        payload = f"LANACASH://pay?to={_state.accounts[body.account_id]['rib']};REF={rid}{amount}"
        _state.payment_requests[rid] = {"account_id": body.account_id, "label": body.label}
        return PaymentRequestOut(request_id=rid, qr_payload=payload, expires_at=_DEFAULT_CLOCK + timedelta(days=1))


class PayRequestIn(BaseModel):
    amount: Amount
    payer: str = "Client Lana Cash"
    value_date: date | None = None


@app.post("/payment-requests/{request_id}/simulate-payment", response_model=PaymentOut, tags=["Lana Cash"],
          summary="Mock only: a customer pays the QR (e.g. a tip)")
def simulate_qr_payment(request_id: str, body: PayRequestIn):
    with _lock:
        pr = _state.payment_requests.get(request_id)
        if not pr:
            raise HTTPException(404, detail={"code": "REQUEST_NOT_FOUND", "message": request_id})
        payer = _merchant_account(Merchant(name=body.payer))
        _state.accounts[payer]["overdraft"] = True
        at, vd = _now(body.value_date)
        _book(payer, pr["account_id"], _cents(body.amount), pr["label"], "lana_cash_qr", vd)
        return PaymentOut(payment_id=_next("QRP"), status="executed", executed_at=at, value_date=vd)


def _loan_out(loan: dict) -> LoanOut:
    return LoanOut(loan_id=loan["loan_id"], status=loan["status"], amount=_amount(loan["amount"]),
                   fee=_amount(loan["fee"]), total_to_repay=_amount(loan["amount"] + loan["fee"]),
                   outstanding=_amount(loan["outstanding"]), purpose=loan["purpose"],
                   repayment_share_bps=loan["repayment_share_bps"])


@app.post("/loans/offers", response_model=LoanOut, status_code=201, tags=["Sofac"])
def create_loan_offer(body: LoanOfferIn):
    with _lock:
        if body.customer_id not in _state.customers:
            raise HTTPException(404, detail={"code": "CUSTOMER_NOT_FOUND", "message": body.customer_id})
        cents = _cents(body.amount)
        fee = (cents * body.fee_rate_bps + 5000) // 10000
        lid = _next("LOAN")
        _state.loans[lid] = {"loan_id": lid, "customer_id": body.customer_id, "account_id": body.account_id,
                             "amount": cents, "fee": fee, "outstanding": cents + fee, "status": "offered",
                             "purpose": body.purpose, "repayment_share_bps": body.repayment_share_bps}
        return _loan_out(_state.loans[lid])


@app.post("/loans/{loan_id}/accept", response_model=LoanOut, tags=["Sofac"])
def accept_loan(loan_id: str):
    with _lock:
        loan = _state.loans.get(loan_id)
        if not loan:
            raise HTTPException(404, detail={"code": "LOAN_NOT_FOUND", "message": loan_id})
        if loan["status"] == "offered":
            loan["status"] = "active"
        return _loan_out(loan)


class LoanRepaymentIn(BaseModel):
    debit_account_id: str
    amount: Amount
    reference: str
    value_date: date | None = None


@app.post("/loans/{loan_id}/repayments", response_model=LoanOut, tags=["Sofac"])
def repay_loan(loan_id: str, body: LoanRepaymentIn, idempotency_key: str | None = Header(default=None)):
    with _lock:
        loan = _state.loans.get(loan_id)
        if not loan or loan["status"] != "active":
            raise HTTPException(409, detail={"code": "LOAN_NOT_ACTIVE", "message": loan_id})

        def go():
            cents = min(_cents(body.amount), loan["outstanding"])
            _, vd = _now(body.value_date)
            _book(body.debit_account_id, SOFAC_ACCOUNT, cents, body.reference, "loan_repayment", vd)
            loan["outstanding"] -= cents
            if loan["outstanding"] == 0:
                loan["status"] = "repaid"
            return _loan_out(loan)
        return _idempotent(idempotency_key, f"repay:{loan_id}", go)


@app.post("/payments", response_model=PaymentOut, status_code=201, tags=["Payments"],
          summary="Pay a merchant (e.g. Sofac disbursing an advance straight to the partner garage)")
def merchant_payment(body: MerchantPaymentIn, idempotency_key: str | None = Header(default=None)):
    with _lock:
        def go():
            at, vd = _now(body.value_date)
            _book(body.debit_account_id, _merchant_account(body.merchant), _cents(body.amount), body.reference, "merchant_payment", vd)
            return PaymentOut(payment_id=_next("PAY"), status="executed", executed_at=at, value_date=vd)
        return _idempotent(idempotency_key, "payments", go)


@app.post("/_admin/reset", tags=["Mock admin"], summary="Mock only: reset all state")
def reset(request: Request):
    with _lock:
        _seed()
        return {"status": "reset"}
