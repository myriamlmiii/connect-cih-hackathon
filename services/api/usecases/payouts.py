"""Khlass Daba: receive platform-confirmed shifts, then pay them out the same evening, split into pots."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date

from sqlalchemy import update
from sqlmodel import func, select

from domain import guard as guard_domain
from domain.netting import net_shift, taxable_portion, withholding_for_shift
from domain.split import SplitInputs, cumulative_target, outstanding, split_payout
from domain.tax import cnss_target
from integration.cih_client import CIHError
from store.models import LedgerEntry, Payout, Shift

from . import credit
from .common import Ctx, KhlassError, allocated_total, get_courier, get_courier_by_platform_id, pot_balances, require_consent

COUNTED = ("paid", "no_advance")  # shifts whose turnover already counts for tax/CNSS targets


@dataclass(frozen=True)
class ShiftIn:
    platform_courier_id: str
    shift_id: str
    work_date: date
    orders: int
    earnings: int
    customer_cash_held: int
    withholding: int | None = None  # the platform may send its own figure; otherwise Khlass computes it


def shift_view(s: Shift) -> dict:
    return {
        "shift_id": s.shift_id, "work_date": s.work_date.isoformat(), "orders": s.orders, "earnings": s.earnings,
        "customer_cash_held": s.customer_cash_held, "withholding": s.withholding, "advance": s.advance,
        "owed_to_platform": s.owed_to_platform, "status": s.status,
    }


def _ytd_earnings(ctx: Ctx, courier_id: str, year: int, *, exclude_shift: str | None = None) -> int:
    q = select(func.coalesce(func.sum(Shift.earnings), 0)).where(
        Shift.courier_id == courier_id, Shift.work_date >= date(year, 1, 1), Shift.work_date <= date(year, 12, 31))
    if exclude_shift:
        q = q.where(Shift.shift_id != exclude_shift)
    return int(ctx.session.exec(q).one())


def receive_shift(ctx: Ctx, inp: ShiftIn) -> dict:
    """Platform webhook. Idempotent on shift_id. Requires the courier's consent."""
    courier = get_courier_by_platform_id(ctx.session, inp.platform_courier_id)
    require_consent(courier)
    if inp.earnings < 0 or inp.customer_cash_held < 0 or inp.orders < 0:
        raise KhlassError("INVALID_SHIFT", "Amounts must be positive", 422)

    existing = ctx.session.exec(select(Shift).where(Shift.shift_id == inp.shift_id)).first()
    if existing:
        same = (existing.earnings, existing.customer_cash_held, existing.work_date, existing.orders) == (
            inp.earnings, inp.customer_cash_held, inp.work_date, inp.orders)
        if not same or (inp.withholding is not None and inp.withholding != existing.withholding):
            raise KhlassError("SHIFT_CONFLICT", f"Shift {inp.shift_id} was already received with different figures", 409)
        return shift_view(existing)

    year = inp.work_date.year
    ytd_before = _ytd_earnings(ctx, courier.id, year)
    threshold = ctx.rules.threshold_per_client_annual
    rate = ctx.rules.withholding_rate_bps
    if inp.withholding is None:
        withholding = withholding_for_shift(ytd_before, inp.earnings, threshold, rate)
        taxable = taxable_portion(ytd_before, inp.earnings, threshold)
    else:
        # The platform's figure is authoritative: the part it withheld on is not under the 1% regime.
        withholding = inp.withholding
        if withholding > inp.earnings:
            raise KhlassError("INVALID_SHIFT", "Withholding cannot exceed earnings", 422)
        withheld_base = min(inp.earnings, -(-withholding * 10_000 // rate)) if rate else 0
        taxable = inp.earnings - withheld_base
    netting = net_shift(inp.earnings, inp.customer_cash_held, withholding)

    shift = Shift(
        shift_id=inp.shift_id, courier_id=courier.id, work_date=inp.work_date, orders=inp.orders,
        earnings=inp.earnings, customer_cash_held=inp.customer_cash_held, withholding=withholding,
        taxable=taxable, advance=netting.advance,
        owed_to_platform=netting.owed_to_platform, status="available" if netting.advance > 0 else "no_advance",
    )
    if courier.first_activity is None or inp.work_date < courier.first_activity:
        courier.first_activity = inp.work_date
        ctx.session.add(courier)
    ctx.session.add(shift)
    ctx.session.commit()
    ctx.session.refresh(shift)
    return shift_view(shift)


def _counted_shifts(ctx: Ctx, courier_id: str, plus: Shift) -> list[Shift]:
    rows = ctx.session.exec(select(Shift).where(Shift.courier_id == courier_id, Shift.status.in_(COUNTED))).all()
    return [*rows, plus]


def _split_inputs(ctx: Ctx, shift: Shift) -> tuple[SplitInputs, guard_domain.GuardProjection, int]:
    courier = get_courier(ctx.session, shift.courier_id)
    rules = ctx.rules
    tax_rate = rules.tax_rate_bps(courier.activity)
    counted = _counted_shifts(ctx, courier.id, shift)

    taxable_total = sum(s.taxable for s in counted)
    tax_due = outstanding(cumulative_target(taxable_total, tax_rate), allocated_total(ctx.session, courier.id, "tax"))

    turnover_total = sum(s.earnings for s in counted)
    months = len({(s.work_date.year, s.work_date.month) for s in counted})
    cnss_due = outstanding(cnss_target(rules, turnover_total, months), allocated_total(ctx.session, courier.id, "cnss"))

    year = shift.work_date.year
    ytd_before = sum(s.earnings for s in counted if s.work_date.year == year and s.shift_id != shift.shift_id)
    projection = guard_domain.project(rules, today=shift.work_date, first_activity=courier.first_activity or shift.work_date,
                                      ytd_turnover=ytd_before, tax_rate_bps=tax_rate)
    guard_due = guard_domain.reserve_for_shift(projection, reserved_so_far=allocated_total(ctx.session, courier.id, "guard", year=year),
                                               earnings=shift.earnings)

    repayment_due = credit.repayment_due(ctx, courier, shift)

    return (SplitInputs(advance=shift.advance, tax_due=tax_due, cnss_due=cnss_due, repayment_due=repayment_due,
                        guard_due=guard_due, savings_bps=courier.savings_bps), projection, tax_rate)


def claim_payout(ctx: Ctx, courier_id: str, shift_id: str) -> dict:
    """The courier taps "Get paid now": CIH advances the netted amount, Khlass sorts it into pots."""
    courier = get_courier(ctx.session, courier_id)
    require_consent(courier)
    shift = ctx.session.exec(select(Shift).where(Shift.shift_id == shift_id, Shift.courier_id == courier_id)).first()
    if not shift:
        raise KhlassError("SHIFT_NOT_FOUND", f"No shift {shift_id} for this courier", 404)
    if shift.status == "paid":
        payout = ctx.session.exec(select(Payout).where(Payout.shift_id == shift_id)).first()
        return payout_view(payout, shift)
    if shift.status == "claiming":
        raise KhlassError("PAYOUT_IN_PROGRESS", "This payout is already being sent", 409)
    if shift.status != "available":
        raise KhlassError("NOTHING_TO_PAY", "Nothing to advance for this shift", 409)

    # Atomic claim: only one request can move the shift from available to claiming.
    won = ctx.session.exec(update(Shift).where(Shift.id == shift.id, Shift.status == "available")
                           .values(status="claiming")).rowcount
    ctx.session.commit()
    if won != 1:
        ctx.session.refresh(shift)
        if shift.status == "paid":
            payout = ctx.session.exec(select(Payout).where(Payout.shift_id == shift_id)).first()
            return payout_view(payout, shift)
        raise KhlassError("PAYOUT_IN_PROGRESS", "This payout is already being sent", 409)
    ctx.session.refresh(shift)

    try:
        inputs, _projection, _ = _split_inputs(ctx, shift)
        alloc = split_payout(inputs)
        executed = ctx.cih.transfer(
            debit_account_id=ctx.cih.advances_account_id, credit_account_id=courier.cih_account_id,
            amount=shift.advance, reference=f"Connect payout {shift.shift_id}", value_date=shift.work_date,
            idempotency_key=f"payout:{shift.shift_id}")
    except Exception as exc:
        ctx.session.rollback()
        ctx.session.exec(update(Shift).where(Shift.id == shift.id).values(status="available"))
        ctx.session.commit()
        if isinstance(exc, CIHError):
            raise KhlassError("PAYOUT_FAILED", f"CIH transfer failed: {exc.message}", 502) from exc
        raise

    if alloc.repayment:
        credit.collect_repayment(ctx, courier, shift, alloc.repayment)

    for pot in ("tax", "cnss", "guard", "savings", "spend"):
        amount = getattr(alloc, pot)
        if amount:
            ctx.session.add(LedgerEntry(courier_id=courier.id, entry_date=shift.work_date, pot=pot, amount=amount,
                                        kind="allocation", ref=shift.shift_id))

    # After the 80k crossing, the client withholds at source; release the reserve to keep income steady.
    if shift.withholding:
        reserve = pot_balances(ctx.session, courier.id)["guard"]
        release = min(shift.withholding, reserve)
        if release:
            ctx.session.add(LedgerEntry(courier_id=courier.id, entry_date=shift.work_date, pot="guard", amount=-release,
                                        kind="release", ref=shift.shift_id))
            ctx.session.add(LedgerEntry(courier_id=courier.id, entry_date=shift.work_date, pot="spend", amount=release,
                                        kind="release", ref=shift.shift_id))

    payout = Payout(courier_id=courier.id, shift_id=shift.shift_id, paid_on=shift.work_date, amount=shift.advance,
                    transfer_id=executed.id, **alloc.as_dict())
    shift.status = "paid"
    ctx.session.add(payout)
    ctx.session.add(shift)
    ctx.session.commit()
    ctx.session.refresh(payout)
    return payout_view(payout, shift)


def payout_view(p: Payout, s: Shift) -> dict:
    return {
        "payout_id": p.id, "shift_id": p.shift_id, "paid_on": p.paid_on.isoformat(), "amount": p.amount,
        "transfer_id": p.transfer_id, "earnings": s.earnings, "customer_cash_held": s.customer_cash_held,
        "withholding": s.withholding,
        "split": {"tax": p.tax, "cnss": p.cnss, "repayment": p.repayment, "guard": p.guard, "savings": p.savings, "spend": p.spend},
    }


def get_payout(ctx: Ctx, courier_id: str, payout_id: int) -> dict:
    p = ctx.session.get(Payout, payout_id)
    if not p or p.courier_id != courier_id:
        raise KhlassError("PAYOUT_NOT_FOUND", "No such payout", 404)
    s = ctx.session.exec(select(Shift).where(Shift.shift_id == p.shift_id)).one()
    return payout_view(p, s)
