"""Request bodies. Money on the wire is a decimal string in MAD (e.g. "312.00"); responses use int centimes."""
from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from domain.money import parse_mad


class Money(BaseModel):
    value: str = Field(examples=["312.00"])
    currency: Literal["MAD"] = "MAD"

    @field_validator("value")
    @classmethod
    def _valid(cls, v: str) -> str:
        c = parse_mad(v)
        if c < 0:
            raise ValueError("amount must be >= 0")
        return v

    @property
    def centimes(self) -> int:
        return parse_mad(self.value)


class ShiftWebhook(BaseModel):
    courier_id: str = Field(description="Platform courier id, e.g. GLV-4521")
    shift_id: str
    work_date: date
    orders: int = Field(ge=0)
    earnings: Money
    customer_cash_held: Money
    withholding: Money | None = None
    timestamp: datetime


class SettlementWebhook(BaseModel):
    period_end: date


class IdentityIn(BaseModel):
    cnie_captured: bool
    selfie_captured: bool


class OtpIn(BaseModel):
    code: str


class ConsentIn(BaseModel):
    accepted: bool


class SplitIn(BaseModel):
    savings_bps: int


class UnlockIn(BaseModel):
    method: Literal["pin", "biometric"]
    pin: str | None = None


class ClaimIn(BaseModel):
    shift_id: str
