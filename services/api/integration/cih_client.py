"""The CIHClient interface: every banking action Khlass takes goes through here.

Amounts are integer centimes on this side of the interface. The wire format (decimal strings, paths,
auth) lives only in cih_http.py, so moving from the mock to CIH's real sandbox is a one-file change.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from typing import Protocol

from domain.money import Centimes


class CIHError(Exception):
    """A CIH call failed (business rejection or transport)."""

    def __init__(self, code: str, message: str, status: int | None = None):
        super().__init__(f"{code}: {message}")
        self.code = code
        self.message = message
        self.status = status


@dataclass(frozen=True)
class Customer:
    customer_id: str
    kyc_status: str


@dataclass(frozen=True)
class Account:
    account_id: str
    rib: str


@dataclass(frozen=True)
class Transaction:
    transaction_id: str
    booking_date: date
    amount: Centimes  # signed: credit > 0, debit < 0
    counterparty: str
    reference: str
    channel: str


@dataclass(frozen=True)
class Executed:
    id: str
    value_date: date


@dataclass(frozen=True)
class PaymentRequest:
    request_id: str
    qr_payload: str


@dataclass(frozen=True)
class Loan:
    loan_id: str
    status: str
    amount: Centimes
    fee: Centimes
    total_to_repay: Centimes
    outstanding: Centimes


class CIHClient(Protocol):
    # onboarding
    def create_customer(self, *, first_name: str, last_name: str, national_id: str, phone: str, kyc_evidence: dict) -> Customer: ...
    def create_account(self, *, customer_id: str, product: str = "compte_khlass") -> Account: ...

    # accounts
    def get_balance(self, account_id: str) -> Centimes: ...
    def list_transactions(self, account_id: str, limit: int = 50) -> list[Transaction]: ...

    # payments
    def transfer(self, *, debit_account_id: str, credit_account_id: str, amount: Centimes, reference: str,
                 value_date: date, idempotency_key: str) -> Executed: ...
    def card_payment(self, *, account_id: str, merchant_name: str, mcc: str, amount: Centimes, reference: str,
                     value_date: date, idempotency_key: str) -> Executed: ...
    def payment_request(self, *, account_id: str, label: str, amount: Centimes | None = None) -> PaymentRequest: ...
    def merchant_payment(self, *, debit_account_id: str, merchant_name: str, amount: Centimes, reference: str,
                         value_date: date, idempotency_key: str) -> Executed: ...

    # credit (Sofac)
    def loan_offer(self, *, customer_id: str, account_id: str, amount: Centimes, purpose: str, fee_rate_bps: int,
                   repayment_share_bps: int) -> Loan: ...
    def loan_accept(self, loan_id: str) -> Loan: ...
    def loan_repayment(self, *, loan_id: str, debit_account_id: str, amount: Centimes, reference: str,
                       value_date: date, idempotency_key: str) -> Loan: ...

    # institutional accounts used by Khlass (CIH advances book, platform settlement, Sofac disbursement)
    @property
    def advances_account_id(self) -> str: ...
    @property
    def platform_settlement_account_id(self) -> str: ...
    @property
    def lender_account_id(self) -> str: ...
