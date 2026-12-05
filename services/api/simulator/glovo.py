"""A fake Glovo backend for the demo. It owns the courier's shifts and confirms them to Khlass after consent.

Not part of Khlass: in production this is the platform's own system calling POST /platform/shifts.
Everything here is deterministic (seeded by date) so the demo plays out the same way every time.
"""
from __future__ import annotations

import random
from datetime import date, timedelta

from sqlmodel import func, select

from domain.money import mad
from domain.tax import quarter_bounds, quarter_of
from store.models import Courier, PlatformShift, Shift
from usecases import payouts, settlement
from usecases.common import Ctx, get_courier_by_platform_id, set_today, today

DEMO_PLATFORM_ID = "GLV-4521"
RNG_SEED = 4521
DAY1_EARNINGS = mad(312)
DAY2_CASH = mad(200)


def _shift_id(pid: str, d: date) -> str:
    return f"{pid}-{d.strftime('%Y%m%d')}"


def _rng(d: date) -> random.Random:
    return random.Random(RNG_SEED * 1_000_003 + d.toordinal())


def _next_work_day(d: date) -> date:
    n = d + timedelta(days=1)
    while n.weekday() == 6:  # Sunday off
        n += timedelta(days=1)
    return n


def _generated_day(d: date) -> tuple[int, int, int]:
    """(orders, earnings, customer cash held) for an ordinary day."""
    r = _rng(d)
    busy = 1.25 if d.weekday() in (4, 5) else 1.0
    orders = max(6, round(r.randint(10, 17) * busy))
    earnings = sum(r.randint(1650, 2350) for _ in range(orders))  # 16.50–23.50 MAD per order
    cash = 0
    if r.random() < 0.3:
        cash = min(earnings * 6 // 10, r.randint(40, 180) * 100)
    return orders, earnings, cash


def seed(ctx: Ctx) -> None:
    """Youssef finished his Monday shift on Glovo: MAD 312, no customer cash."""
    start = today(ctx.session)
    ctx.session.add(PlatformShift(shift_id=_shift_id(DEMO_PLATFORM_ID, start), platform_courier_id=DEMO_PLATFORM_ID,
                                  work_date=start, orders=14, earnings=DAY1_EARNINGS, customer_cash_held=0))
    ctx.session.commit()


def today_view(ctx: Ctx, pid: str) -> dict:
    now = today(ctx.session)
    shift = ctx.session.exec(select(PlatformShift).where(PlatformShift.platform_courier_id == pid,
                                                         PlatformShift.work_date == now)).first()
    week_start = now - timedelta(days=now.weekday())
    week = ctx.session.exec(select(func.coalesce(func.sum(PlatformShift.earnings), 0)).where(
        PlatformShift.platform_courier_id == pid, PlatformShift.work_date >= week_start,
        PlatformShift.work_date <= now)).one()
    return {
        "date": now.isoformat(), "platform_courier_id": pid,
        "orders": shift.orders if shift else 0, "earnings": shift.earnings if shift else 0,
        "customer_cash_held": shift.customer_cash_held if shift else 0, "week_earnings": int(week),
        "shift_done": bool(shift),
    }


def _consented(ctx: Ctx, pid: str) -> Courier | None:
    c = ctx.session.exec(select(Courier).where(Courier.platform_courier_id == pid)).first()
    return c if c and c.status == "consented" else None


def send_unsent(ctx: Ctx, pid: str = DEMO_PLATFORM_ID) -> list[dict]:
    """The platform confirms every completed shift it has not yet sent, for a courier who consented."""
    if not _consented(ctx, pid):
        return []
    sent = []
    for ps in ctx.session.exec(select(PlatformShift).where(PlatformShift.platform_courier_id == pid,
                                                           PlatformShift.sent_to_khlass == False)  # noqa: E712
                               .order_by(PlatformShift.work_date)).all():
        sent.append(payouts.receive_shift(ctx, payouts.ShiftIn(
            platform_courier_id=pid, shift_id=ps.shift_id, work_date=ps.work_date, orders=ps.orders,
            earnings=ps.earnings, customer_cash_held=ps.customer_cash_held)))
        ps.sent_to_khlass = True
        ctx.session.add(ps)
        ctx.session.commit()
    return sent


def _add_day(ctx: Ctx, pid: str, d: date, orders: int, earnings: int, cash: int) -> None:
    ctx.session.add(PlatformShift(shift_id=_shift_id(pid, d), platform_courier_id=pid, work_date=d, orders=orders,
                                  earnings=earnings, customer_cash_held=cash))
    set_today(ctx.session, d)
    ctx.session.commit()


def next_shift(ctx: Ctx, pid: str = DEMO_PLATFORM_ID) -> dict:
    d = _next_work_day(today(ctx.session))
    orders, earnings, _cash = _generated_day(d)
    _add_day(ctx, pid, d, orders, earnings, 0)
    send_unsent(ctx, pid)
    return {"date": d.isoformat(), "earnings": earnings, "customer_cash_held": 0}


def shift_with_cash(ctx: Ctx, pid: str = DEMO_PLATFORM_ID) -> dict:
    """First time: the scripted day 2 (earned MAD 312, holding MAD 200 of customer cash). Later: a generated cash day."""
    d = _next_work_day(today(ctx.session))
    has_cash_day = ctx.session.exec(select(PlatformShift).where(PlatformShift.platform_courier_id == pid,
                                                                PlatformShift.customer_cash_held > 0)).first()
    if has_cash_day:
        orders, earnings, _ = _generated_day(d)
        cash = min(earnings * 6 // 10, mad(150))
    else:
        orders, earnings, cash = 13, DAY1_EARNINGS, DAY2_CASH
    _add_day(ctx, pid, d, orders, earnings, cash)
    send_unsent(ctx, pid)
    return {"date": d.isoformat(), "earnings": earnings, "customer_cash_held": cash}


def fast_forward(ctx: Ctx, until: date, pid: str = DEMO_PLATFORM_ID, *, target_quarter_turnover: int | None = None) -> dict:
    """Generate every working day up to `until`, confirm, pay out (the courier taps each evening) and settle weekly.

    If target_quarter_turnover is given, the quarter containing `until` totals exactly that amount.
    """
    courier = get_courier_by_platform_id(ctx.session, pid)
    start = today(ctx.session)
    days: list[date] = []
    d = start
    while True:
        d = _next_work_day(d)
        if d > until:
            break
        # one extra rest day most weeks (about 22 shifts a month)
        if _rng(d).random() < 0.14:
            continue
        days.append(d)
    generated = [(day, *_generated_day(day)) for day in days]

    if target_quarter_turnover is not None and generated:
        q_start, q_end = quarter_bounds(until.year, quarter_of(until))
        so_far = int(ctx.session.exec(select(func.coalesce(func.sum(PlatformShift.earnings), 0)).where(
            PlatformShift.platform_courier_id == pid, PlatformShift.work_date >= q_start,
            PlatformShift.work_date <= q_end)).one())
        in_q = [i for i, g in enumerate(generated) if q_start <= g[0] <= q_end]
        remaining = target_quarter_turnover - so_far
        raw_total = sum(generated[i][2] for i in in_q)
        if in_q and remaining > 0 and raw_total > 0:
            scaled = [generated[i][2] * remaining // raw_total for i in in_q]
            scaled[-1] += remaining - sum(scaled)
            for i, e in zip(in_q, scaled):
                day, orders, _, cash = generated[i]
                generated[i] = (day, orders, e, min(cash, e * 6 // 10))

    _claim_all_available(ctx, courier.id)  # anything left from before the fast-forward
    last_settled_week: date | None = None
    for day, orders, earnings, cash in generated:
        _add_day(ctx, pid, day, orders, earnings, cash)
        send_unsent(ctx, pid)
        _claim_all_available(ctx, courier.id)
        # Glovo settles with CIH every Sunday for the week just ended
        week_end = day - timedelta(days=day.weekday() + 1)
        if week_end >= start and week_end != last_settled_week:
            settlement.settle(ctx, period_end=week_end)
            last_settled_week = week_end
    set_today(ctx.session, until)
    ctx.session.commit()
    return {"until": until.isoformat(), "shifts": len(generated)}


def _claim_all_available(ctx: Ctx, courier_id: str) -> None:
    """The courier taps "Get paid now" every evening during a fast-forward."""
    if ctx.session.get(Courier, courier_id).status != "consented":
        return
    for sh in ctx.session.exec(select(Shift).where(Shift.courier_id == courier_id, Shift.status == "available")
                               .order_by(Shift.work_date)).all():
        payouts.claim_payout(ctx, courier_id, sh.shift_id)


def quarter_end(ctx: Ctx, pid: str = DEMO_PLATFORM_ID, *, q1_target: int | None = None) -> dict:
    now = today(ctx.session)
    _, q_end = quarter_bounds(now.year, quarter_of(now))
    if now == q_end:  # already at quarter end: go to the next one
        _, q_end = quarter_bounds(*((now.year, quarter_of(now) + 1) if quarter_of(now) < 4 else (now.year + 1, 1)))
    target = q1_target if (quarter_of(q_end) == 1) else None
    return fast_forward(ctx, q_end, pid, target_quarter_turnover=target)
