"""SQLModel tables. Money columns are int centimes."""
from __future__ import annotations

from datetime import date
from typing import Optional

from sqlmodel import Field, SQLModel


class DemoClock(SQLModel, table=True):
    id: int = Field(default=1, primary_key=True)
    today: date


class Courier(SQLModel, table=True):
    id: str = Field(primary_key=True)
    platform: str = "glovo"
    platform_courier_id: str = Field(index=True, unique=True)
    first_name: str
    last_name: str
    national_id: str
    phone: str
    city: str
    activity: str = "services"  # services | commerce | crafts
    # onboarding: invited -> identity_checked -> account_open -> consented
    status: str = "invited"
    cih_customer_id: Optional[str] = None
    cih_account_id: Optional[str] = None
    rib: Optional[str] = None
    consent_on: Optional[date] = None
    split_configured: bool = False
    savings_bps: int = 1000
    first_activity: Optional[date] = None


class Shift(SQLModel, table=True):
    """A shift the platform confirmed to Khlass (after consent). Netting is computed on receipt."""
    id: Optional[int] = Field(default=None, primary_key=True)
    shift_id: str = Field(index=True, unique=True)  # platform's id, idempotency key
    courier_id: str = Field(index=True, foreign_key="courier.id")
    work_date: date = Field(index=True)
    orders: int = 0
    earnings: int
    customer_cash_held: int = 0
    withholding: int = 0
    taxable: int = 0
    advance: int = 0
    owed_to_platform: int = 0
    status: str = "available"  # available | claiming | paid | no_advance
    settled: bool = False


class Payout(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    courier_id: str = Field(index=True, foreign_key="courier.id")
    shift_id: str = Field(index=True, unique=True)  # one payout per shift, enforced by the database
    paid_on: date
    amount: int
    transfer_id: str
    tax: int = 0
    cnss: int = 0
    repayment: int = 0
    guard: int = 0
    savings: int = 0
    spend: int = 0


class LedgerEntry(SQLModel, table=True):
    """Virtual pots over the single CIH account. Sum of pot balances == CIH account balance."""
    id: Optional[int] = Field(default=None, primary_key=True)
    courier_id: str = Field(index=True, foreign_key="courier.id")
    entry_date: date = Field(index=True)
    pot: str  # tax | cnss | guard | savings | spend
    amount: int  # signed
    kind: str  # allocation | tax_payment | release | spend
    ref: str = ""


class Declaration(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    courier_id: str = Field(index=True, foreign_key="courier.id")
    year: int
    quarter: int
    turnover: int
    taxable_turnover: int
    tax_due: int
    status: str = "draft"  # draft | confirmed | paid
    confirmed_on: Optional[date] = None
    paid_on: Optional[date] = None
    payment_id: Optional[str] = None


class Settlement(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    platform: str = "glovo"
    period_start: date
    period_end: date
    shifts: int
    amount: int
    transfer_id: str
    settled_on: date


class UnlockSession(SQLModel, table=True):
    token: str = Field(primary_key=True)
    courier_id: str = Field(index=True)


class PlatformShift(SQLModel, table=True):
    """The fake Glovo backend's own record of shifts (simulator only, not Khlass data)."""
    id: Optional[int] = Field(default=None, primary_key=True)
    shift_id: str = Field(index=True, unique=True)
    platform_courier_id: str = Field(index=True)
    work_date: date
    orders: int
    earnings: int
    customer_cash_held: int
    sent_to_khlass: bool = False
