"""Demo lifecycle: reset to the scripted starting point (Monday 4 January 2027, Youssef not yet enrolled)."""
from __future__ import annotations

import secrets
from datetime import date

from sqlmodel import select

from store.db import create_all, drop_all
from store.models import Courier, UnlockSession

from .common import Ctx, KhlassError, get_courier, set_today, today

DEMO_COURIER_ID = "youssef"
DEMO_PIN = "1234"


def seed_courier(ctx: Ctx) -> Courier:
    c = Courier(id=DEMO_COURIER_ID, platform="glovo", platform_courier_id="GLV-4521", first_name="Youssef",
                last_name="El Amrani", national_id="BE845213", phone="+212661234521", city="Casablanca",
                activity="services", savings_bps=ctx.rules.savings_default_bps)
    ctx.session.add(c)
    ctx.session.commit()
    return c


def reset(ctx: Ctx, start: date, reset_bank) -> dict:
    from simulator import glovo  # local import: simulator depends on use cases

    ctx.session.close()
    drop_all()
    create_all()
    reset_bank()
    set_today(ctx.session, start)
    ctx.session.commit()
    seed_courier(ctx)
    glovo.seed(ctx)
    return state(ctx)


def state(ctx: Ctx) -> dict:
    c = ctx.session.get(Courier, DEMO_COURIER_ID)
    return {
        "today": today(ctx.session).isoformat(),
        "courier_id": DEMO_COURIER_ID,
        "platform_courier_id": c.platform_courier_id if c else None,
        "status": c.status if c else None,
        "split_configured": c.split_configured if c else False,
    }


def unlock(ctx: Ctx, courier_id: str, *, method: str, pin: str | None) -> dict:
    get_courier(ctx.session, courier_id)
    if method == "pin" and pin != DEMO_PIN:
        raise KhlassError("PIN_INVALID", "Wrong code", 401)
    if method not in ("pin", "biometric"):
        raise KhlassError("UNLOCK_METHOD", "Use pin or biometric", 422)
    token = secrets.token_urlsafe(24)
    ctx.session.add(UnlockSession(token=token, courier_id=courier_id))
    ctx.session.commit()
    return {"token": token}


def check_session(ctx: Ctx, courier_id: str, token: str | None) -> None:
    if not token:
        raise KhlassError("LOCKED", "Unlock Khlass to see balances", 401)
    s = ctx.session.exec(select(UnlockSession).where(UnlockSession.token == token)).first()
    if not s or s.courier_id != courier_id:
        raise KhlassError("LOCKED", "Unlock Khlass to see balances", 401)
