"""Quarterly auto-entrepreneur declaration: prepared by Khlass, confirmed by the courier, paid on the official portal."""
from __future__ import annotations

from sqlmodel import select

from domain.tax import declaration_figures, quarter_bounds
from integration.cih_client import CIHError
from store.models import Declaration, LedgerEntry, Shift

from .common import Ctx, KhlassError, get_courier, pot_balances, require_consent, today
from .wallet import _ready_declaration

PORTAL_MERCHANT = "Portail auto-entrepreneur — Barid Al-Maghrib"
PORTAL_MCC = "9311"  # tax payments


def _figures(ctx: Ctx, courier_id: str, year: int, quarter: int):
    c = get_courier(ctx.session, courier_id)
    start, end = quarter_bounds(year, quarter)
    shifts = ctx.session.exec(select(Shift).where(Shift.courier_id == courier_id, Shift.work_date >= start,
                                                  Shift.work_date <= end)).all()
    return declaration_figures(year, quarter, sum(s.earnings for s in shifts), sum(s.taxable for s in shifts),
                               ctx.rules.tax_rate_bps(c.activity)), len(shifts)


def _get_or_create(ctx: Ctx, courier_id: str, year: int, quarter: int) -> Declaration:
    decl = ctx.session.exec(select(Declaration).where(Declaration.courier_id == courier_id, Declaration.year == year,
                                                      Declaration.quarter == quarter)).first()
    figs, _ = _figures(ctx, courier_id, year, quarter)
    if decl is None:
        decl = Declaration(courier_id=courier_id, year=year, quarter=quarter, turnover=figs.turnover,
                           taxable_turnover=figs.taxable_turnover, tax_due=figs.tax_due)
        ctx.session.add(decl)
        ctx.session.commit()
        ctx.session.refresh(decl)
    elif decl.status == "draft":  # refresh figures until confirmed
        decl.turnover, decl.taxable_turnover, decl.tax_due = figs.turnover, figs.taxable_turnover, figs.tax_due
        ctx.session.add(decl)
        ctx.session.commit()
    return decl


def _view(ctx: Ctx, decl: Declaration) -> dict:
    figs, n = _figures(ctx, decl.courier_id, decl.year, decl.quarter)
    pots = pot_balances(ctx.session, decl.courier_id)
    start, end = quarter_bounds(decl.year, decl.quarter)
    return {
        "year": decl.year, "quarter": decl.quarter, "period_start": start.isoformat(), "period_end": end.isoformat(),
        "status": decl.status, "turnover": decl.turnover, "taxable_turnover": decl.taxable_turnover,
        "withheld_turnover": decl.turnover - decl.taxable_turnover, "tax_rate_bps": figs.tax_rate_bps,
        "tax_due": decl.tax_due, "deadline": figs.deadline.isoformat(), "shifts": n,
        "tax_pot": pots["tax"], "already_saved": pots["tax"] >= decl.tax_due,
        "confirmed_on": decl.confirmed_on.isoformat() if decl.confirmed_on else None,
        "paid_on": decl.paid_on.isoformat() if decl.paid_on else None, "payment_id": decl.payment_id,
        "portal": PORTAL_MERCHANT,
    }


def current_declaration(ctx: Ctx, courier_id: str) -> dict | None:
    c = get_courier(ctx.session, courier_id)
    require_consent(c)
    ready = _ready_declaration(ctx, courier_id, today(ctx.session))
    if ready:
        return _view(ctx, _get_or_create(ctx, courier_id, ready["year"], ready["quarter"]))
    last_paid = ctx.session.exec(select(Declaration).where(Declaration.courier_id == courier_id, Declaration.status == "paid")
                                 .order_by(Declaration.year.desc(), Declaration.quarter.desc())).first()
    return _view(ctx, last_paid) if last_paid else None


def _require_ready(ctx: Ctx, courier_id: str, year: int, quarter: int) -> Declaration | None:
    """Only the quarter that has ended (and is not paid) can be confirmed or paid. Returns a paid one for idempotency."""
    require_consent(get_courier(ctx.session, courier_id))
    existing = ctx.session.exec(select(Declaration).where(Declaration.courier_id == courier_id, Declaration.year == year,
                                                          Declaration.quarter == quarter)).first()
    if existing and existing.status == "paid":
        return existing
    ready = _ready_declaration(ctx, courier_id, today(ctx.session))
    if not ready or (ready["year"], ready["quarter"]) != (year, quarter):
        raise KhlassError("NOT_READY", "This quarter is not finished yet: the declaration opens at quarter end", 409)
    return None


def confirm(ctx: Ctx, courier_id: str, year: int, quarter: int) -> dict:
    paid = _require_ready(ctx, courier_id, year, quarter)
    if paid:
        return _view(ctx, paid)
    decl = _get_or_create(ctx, courier_id, year, quarter)
    if decl.status == "draft":
        decl.status = "confirmed"
        decl.confirmed_on = today(ctx.session)
        ctx.session.add(decl)
        ctx.session.commit()
    return _view(ctx, decl)


def pay(ctx: Ctx, courier_id: str, year: int, quarter: int) -> dict:
    c = get_courier(ctx.session, courier_id)
    paid = _require_ready(ctx, courier_id, year, quarter)
    if paid:
        return _view(ctx, paid)
    decl = _get_or_create(ctx, courier_id, year, quarter)
    if decl.status != "confirmed":
        raise KhlassError("NOT_CONFIRMED", "Confirm the declaration before paying", 409)
    pots = pot_balances(ctx.session, courier_id)
    if pots["tax"] < decl.tax_due:
        raise KhlassError("TAX_POT_SHORT", "The tax pot does not cover the amount due yet", 409)
    now = today(ctx.session)
    if decl.tax_due:
        try:
            executed = ctx.cih.card_payment(account_id=c.cih_account_id, merchant_name=PORTAL_MERCHANT, mcc=PORTAL_MCC,
                                            amount=decl.tax_due, reference=f"Déclaration T{quarter} {year}",
                                            value_date=now, idempotency_key=f"tax:{courier_id}:{year}:{quarter}")
        except CIHError as exc:
            raise KhlassError("PAYMENT_FAILED", f"Card payment failed: {exc.message}", 502) from exc
        ctx.session.add(LedgerEntry(courier_id=courier_id, entry_date=now, pot="tax", amount=-decl.tax_due,
                                    kind="tax_payment", ref=f"{year}-Q{quarter}"))
        decl.payment_id = executed.id
    decl.status = "paid"
    decl.paid_on = now
    ctx.session.add(decl)
    ctx.session.commit()
    return _view(ctx, decl)
