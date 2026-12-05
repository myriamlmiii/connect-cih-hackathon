"""Platform settlement: on its normal payday the platform repays CIH the advances it confirmed."""
from __future__ import annotations

from datetime import date

from sqlmodel import select

from integration.cih_client import CIHError
from store.models import Settlement, Shift

from .common import Ctx, KhlassError


def settle(ctx: Ctx, *, period_end: date, platform: str = "glovo") -> dict:
    shifts = ctx.session.exec(select(Shift).where(Shift.status == "paid", Shift.settled == False,  # noqa: E712
                                                  Shift.work_date <= period_end)).all()
    if not shifts:
        return {"shifts": 0, "amount": 0, "transfer_id": None}
    amount = sum(s.advance for s in shifts)
    start = min(s.work_date for s in shifts)
    try:
        executed = ctx.cih.transfer(debit_account_id=ctx.cih.platform_settlement_account_id,
                                    credit_account_id=ctx.cih.advances_account_id, amount=amount,
                                    reference=f"Glovo settlement {start.isoformat()}..{period_end.isoformat()}",
                                    value_date=period_end,
                                    idempotency_key=f"settlement:{platform}:{period_end.isoformat()}")
    except CIHError as exc:
        raise KhlassError("SETTLEMENT_FAILED", exc.message, 502) from exc
    for s in shifts:
        s.settled = True
        ctx.session.add(s)
    ctx.session.add(Settlement(platform=platform, period_start=start, period_end=period_end, shifts=len(shifts),
                               amount=amount, transfer_id=executed.id, settled_on=period_end))
    ctx.session.commit()
    return {"shifts": len(shifts), "amount": amount, "transfer_id": executed.id}
