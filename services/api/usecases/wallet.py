"""The courier's wallet view: balance from CIH, pots from the Khlass ledger, shifts ready to pay, weekly chart."""
from __future__ import annotations

from datetime import date, timedelta

from sqlmodel import select

from domain import guard as guard_domain
from domain.tax import quarter_bounds, quarter_of
from store.models import Declaration, Payout, Shift

from .common import Ctx, allocated_total, get_courier, pot_balances, require_consent, today

CHART_WEEKS = 8


def _week_start(d: date) -> date:
    return d - timedelta(days=d.weekday())


def guard_view(ctx: Ctx, courier_id: str) -> dict:
    c = get_courier(ctx.session, courier_id)
    now = today(ctx.session)
    tax_rate = ctx.rules.tax_rate_bps(c.activity)
    year_shifts = ctx.session.exec(select(Shift).where(
        Shift.courier_id == c.id, Shift.work_date >= date(now.year, 1, 1), Shift.work_date <= now)).all()
    ytd = sum(s.earnings for s in year_shifts)
    p = guard_domain.project(ctx.rules, today=now, first_activity=c.first_activity or now, ytd_turnover=ytd, tax_rate_bps=tax_rate)
    reserved = allocated_total(ctx.session, c.id, "guard", year=now.year)
    return {
        "status": p.status, "year": p.year, "client": "Glovo", "ytd_turnover": p.ytd_turnover, "threshold": p.threshold,
        "days_observed": p.days_observed, "min_days": ctx.rules.guard_min_history_days,
        "projected_annual": p.projected_annual, "crossing_date": p.crossing_date.isoformat() if p.crossing_date else None,
        "projected_excess": p.projected_excess, "reserve_target": p.reserve_target, "reserved": reserved,
        "reserve_balance": pot_balances(ctx.session, c.id)["guard"],
        "withholding_rate_bps": p.withholding_rate_bps, "tax_rate_bps": p.tax_rate_bps,
        "progress_bps": min(10_000, ytd * 10_000 // p.threshold) if p.threshold else 0,
    }


def wallet(ctx: Ctx, courier_id: str) -> dict:
    c = get_courier(ctx.session, courier_id)
    require_consent(c)
    now = today(ctx.session)
    balance = ctx.cih.get_balance(c.cih_account_id)
    pots = pot_balances(ctx.session, c.id)

    available = ctx.session.exec(select(Shift).where(Shift.courier_id == c.id, Shift.status == "available")
                                 .order_by(Shift.work_date)).all()
    owed = ctx.session.exec(select(Shift).where(Shift.courier_id == c.id, Shift.status == "no_advance",
                                                Shift.owed_to_platform > 0, Shift.work_date >= now - timedelta(days=6))
                            .order_by(Shift.work_date.desc())).all()
    payouts = ctx.session.exec(select(Payout).where(Payout.courier_id == c.id)
                               .order_by(Payout.paid_on.desc(), Payout.id.desc()).limit(8)).all()

    # weekly chart: last CHART_WEEKS weeks ending this week, payout amounts split by pot
    this_week = _week_start(now)
    weeks = [this_week - timedelta(weeks=i) for i in range(CHART_WEEKS - 1, -1, -1)]
    recent = ctx.session.exec(select(Payout).where(Payout.courier_id == c.id, Payout.paid_on >= weeks[0])).all()
    chart = []
    for w in weeks:
        rows = [p for p in recent if _week_start(p.paid_on) == w]
        chart.append({
            "week_start": w.isoformat(),
            "tax": sum(p.tax for p in rows), "cnss": sum(p.cnss for p in rows), "guard": sum(p.guard for p in rows),
            "savings": sum(p.savings for p in rows), "spend": sum(p.spend + p.repayment for p in rows),
            "total": sum(p.amount for p in rows),
        })

    q = quarter_of(now)
    q_start, q_end = quarter_bounds(now.year, q)
    q_turnover = sum(s.earnings for s in ctx.session.exec(select(Shift).where(
        Shift.courier_id == c.id, Shift.work_date >= q_start, Shift.work_date <= q_end)).all())

    ready = _ready_declaration(ctx, c.id, now)
    payout_shifts = {s.shift_id: s for s in ctx.session.exec(select(Shift).where(
        Shift.shift_id.in_([p.shift_id for p in payouts]))).all()} if payouts else {}

    return {
        "today": now.isoformat(),
        "courier": {"first_name": c.first_name, "rib": c.rib, "account_id": c.cih_account_id},
        "balance": balance,
        "pots": pots,
        "ledger_matches_bank": sum(pots.values()) == balance,
        "available": [{"shift_id": s.shift_id, "work_date": s.work_date.isoformat(), "orders": s.orders,
                       "earnings": s.earnings, "customer_cash_held": s.customer_cash_held,
                       "withholding": s.withholding, "advance": s.advance} for s in available],
        "owed": [{"shift_id": s.shift_id, "work_date": s.work_date.isoformat(), "earnings": s.earnings,
                  "customer_cash_held": s.customer_cash_held, "owed_to_platform": s.owed_to_platform} for s in owed],
        "recent_payouts": [{"payout_id": p.id, "shift_id": p.shift_id, "paid_on": p.paid_on.isoformat(), "amount": p.amount,
                            "earnings": payout_shifts[p.shift_id].earnings if p.shift_id in payout_shifts else p.amount,
                            "customer_cash_held": payout_shifts[p.shift_id].customer_cash_held if p.shift_id in payout_shifts else 0,
                            "split": {"tax": p.tax, "cnss": p.cnss, "repayment": p.repayment, "guard": p.guard,
                                      "savings": p.savings, "spend": p.spend}} for p in payouts],
        "weekly": chart,
        "quarter": {"year": now.year, "quarter": q, "turnover": q_turnover, "ends_on": q_end.isoformat()},
        "declaration_ready": ready,
        "guard": guard_view(ctx, courier_id),
        "savings_bps": c.savings_bps,
    }


def _ready_declaration(ctx: Ctx, courier_id: str, now: date) -> dict | None:
    """The most recent quarter that has ended (or ends today) and is not paid yet."""
    q = quarter_of(now)
    _, q_end = quarter_bounds(now.year, q)
    year, quarter = (now.year, q) if now == q_end else ((now.year, q - 1) if q > 1 else (now.year - 1, 4))
    start, end = quarter_bounds(year, quarter)
    has_activity = ctx.session.exec(select(Shift).where(Shift.courier_id == courier_id, Shift.work_date >= start,
                                                        Shift.work_date <= end)).first()
    if not has_activity:
        return None
    decl = ctx.session.exec(select(Declaration).where(Declaration.courier_id == courier_id, Declaration.year == year,
                                                      Declaration.quarter == quarter)).first()
    if decl and decl.status == "paid":
        return None
    shifts = ctx.session.exec(select(Shift).where(Shift.courier_id == courier_id, Shift.work_date >= start,
                                                  Shift.work_date <= end)).all()
    courier = get_courier(ctx.session, courier_id)
    tax_due = decl.tax_due if decl and decl.status != "draft" else \
        sum(s.taxable for s in shifts) * ctx.rules.tax_rate_bps(courier.activity) // 10_000
    return {"year": year, "quarter": quarter, "status": decl.status if decl else "draft",
            "tax_due": tax_due, "already_saved": pot_balances(ctx.session, courier_id)["tax"] >= tax_due}
