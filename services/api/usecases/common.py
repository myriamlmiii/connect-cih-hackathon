"""Shared helpers for use cases: errors, clock, ledger queries."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date

from sqlmodel import Session, func, select

from domain.rules import Rules
from integration.cih_client import CIHClient
from store.models import Courier, DemoClock, LedgerEntry

POT_NAMES = ("tax", "cnss", "guard", "savings", "spend")


class KhlassError(Exception):
    def __init__(self, code: str, message: str, status: int = 400):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status


@dataclass
class Ctx:
    """Everything a use case needs. Built per request by the API layer."""
    session: Session
    cih: CIHClient
    rules: Rules


def today(session: Session) -> date:
    clock = session.get(DemoClock, 1)
    if not clock:
        raise KhlassError("NO_CLOCK", "Demo not initialised: call POST /demo/reset", 503)
    return clock.today


def set_today(session: Session, d: date) -> None:
    clock = session.get(DemoClock, 1)
    if clock:
        clock.today = d
    else:
        session.add(DemoClock(id=1, today=d))


def get_courier(session: Session, courier_id: str) -> Courier:
    c = session.get(Courier, courier_id)
    if not c:
        raise KhlassError("COURIER_NOT_FOUND", f"Unknown courier {courier_id}", 404)
    return c


def get_courier_by_platform_id(session: Session, platform_courier_id: str) -> Courier:
    c = session.exec(select(Courier).where(Courier.platform_courier_id == platform_courier_id)).first()
    if not c:
        raise KhlassError("COURIER_NOT_FOUND", f"Unknown platform courier {platform_courier_id}", 404)
    return c


def pot_balances(session: Session, courier_id: str) -> dict[str, int]:
    rows = session.exec(
        select(LedgerEntry.pot, func.coalesce(func.sum(LedgerEntry.amount), 0))
        .where(LedgerEntry.courier_id == courier_id)
        .group_by(LedgerEntry.pot)
    ).all()
    out = {p: 0 for p in POT_NAMES}
    for pot, total in rows:
        out[pot] = int(total)
    return out


def allocated_total(session: Session, courier_id: str, pot: str, *, year: int | None = None) -> int:
    """Lifetime (or calendar-year) amount allocated into a pot, ignoring later payments out of it."""
    q = select(func.coalesce(func.sum(LedgerEntry.amount), 0)).where(
        LedgerEntry.courier_id == courier_id, LedgerEntry.pot == pot, LedgerEntry.kind == "allocation")
    if year is not None:
        q = q.where(LedgerEntry.entry_date >= date(year, 1, 1), LedgerEntry.entry_date <= date(year, 12, 31))
    return int(session.exec(q).one())


def require_consent(courier: Courier) -> None:
    if courier.status != "consented" or not courier.cih_account_id:
        raise KhlassError("NO_CONSENT", "Courier has not opened a Khlass account and consented to data sharing", 409)
