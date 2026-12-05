"""HTTP routes. Each handler parses input, calls one use case, returns its result."""
from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Request

from integration import platform_webhook
from simulator import glovo
from usecases import declarations, demo, onboarding, payouts, settlement, wallet
from usecases.common import Ctx, KhlassError, get_courier, today

from .deps import get_ctx, unlocked
from .schemas import (ClaimIn, ConsentIn, IdentityIn, OtpIn, SettlementWebhook, ShiftWebhook, SplitIn, UnlockIn)

router = APIRouter()


# ------------------------------------------------------------------ health + demo

@router.get("/health", tags=["Demo"])
def health(request: Request):
    return {"status": "ok", "cih_mode": request.app.state.settings.cih_mode}


@router.get("/demo/state", tags=["Demo"])
def demo_state(ctx: Ctx = Depends(get_ctx)):
    return demo.state(ctx)


@router.post("/demo/reset", tags=["Demo"])
def demo_reset(request: Request, ctx: Ctx = Depends(get_ctx)):
    s = request.app.state.settings
    return demo.reset(ctx, date.fromisoformat(s.demo_start_date), request.app.state.reset_bank)


@router.post("/presenter/{action}", tags=["Demo"], summary="Presenter fast-forward buttons (simulate the platform)")
def presenter(action: str, request: Request, ctx: Ctx = Depends(get_ctx)):
    s = request.app.state.settings
    if action == "next-shift":
        result = glovo.next_shift(ctx)
    elif action == "shift-with-cash":
        result = glovo.shift_with_cash(ctx)
    elif action == "quarter-end":
        result = glovo.quarter_end(ctx, q1_target=s.demo_q1_turnover_centimes)
    else:
        raise KhlassError("UNKNOWN_ACTION", f"Unknown presenter action {action}", 404)
    return {"action": action, "result": result, "state": demo.state(ctx)}


# ------------------------------------------------------------------ platform side (Glovo)

@router.get("/sim/glovo/couriers/{platform_courier_id}/today", tags=["Glovo simulator"],
            summary="The fake Glovo backend's own view of the courier's day (not Khlass data)")
def glovo_today(platform_courier_id: str, ctx: Ctx = Depends(get_ctx)):
    return glovo.today_view(ctx, platform_courier_id)


@router.get("/platform/couriers/{platform_courier_id}/khlass-status", tags=["Platform"],
            summary="All the platform may know: enrolled, and when the last payout was sent")
def khlass_status(platform_courier_id: str, ctx: Ctx = Depends(get_ctx)):
    from sqlmodel import select

    from store.models import Courier, Payout

    c = ctx.session.exec(select(Courier).where(Courier.platform_courier_id == platform_courier_id)).first()
    if not c:
        return {"enrolled": False, "last_payout_sent_on": None}
    last = ctx.session.exec(select(Payout).where(Payout.courier_id == c.id).order_by(Payout.paid_on.desc())).first()
    return {"enrolled": c.status == "consented", "last_payout_sent_on": last.paid_on.isoformat() if last else None}


async def _verified_body(request: Request) -> bytes:
    body = await request.body()
    secret = request.app.state.settings.platform_webhook_secret
    if not platform_webhook.verify(secret, body, request.headers.get(platform_webhook.SIGNATURE_HEADER)):
        raise KhlassError("BAD_SIGNATURE", "Webhook signature missing or invalid", 401)
    return body


@router.post("/platform/shifts", tags=["Platform"], status_code=202,
             summary="Shift confirmed by the platform (HMAC-signed). Triggers netting.")
async def platform_shift(request: Request, ctx: Ctx = Depends(get_ctx)):
    body = ShiftWebhook.model_validate_json(await _verified_body(request))
    return payouts.receive_shift(ctx, payouts.ShiftIn(
        platform_courier_id=body.courier_id, shift_id=body.shift_id, work_date=body.work_date, orders=body.orders,
        earnings=body.earnings.centimes, customer_cash_held=body.customer_cash_held.centimes,
        withholding=body.withholding.centimes if body.withholding else None))


@router.post("/platform/settlements", tags=["Platform"], summary="Weekly: the platform repays CIH the advances")
async def platform_settlement(request: Request, ctx: Ctx = Depends(get_ctx)):
    body = SettlementWebhook.model_validate_json(await _verified_body(request))
    return settlement.settle(ctx, period_end=body.period_end)


# ------------------------------------------------------------------ courier: onboarding (no balances)

@router.get("/couriers/{courier_id}/profile", tags=["Courier"])
def profile(courier_id: str, ctx: Ctx = Depends(get_ctx)):
    c = get_courier(ctx.session, courier_id)
    return {"id": c.id, "first_name": c.first_name, "last_name": c.last_name, "status": c.status,
            "split_configured": c.split_configured, "rib": c.rib, "platform_courier_id": c.platform_courier_id,
            "today": today(ctx.session).isoformat()}


@router.post("/couriers/{courier_id}/onboarding/identity", tags=["Onboarding"])
def onboarding_identity(courier_id: str, body: IdentityIn, ctx: Ctx = Depends(get_ctx)):
    return onboarding.submit_identity(ctx, courier_id, cnie_captured=body.cnie_captured, selfie_captured=body.selfie_captured)


@router.post("/couriers/{courier_id}/onboarding/otp", tags=["Onboarding"])
def onboarding_otp(courier_id: str, body: OtpIn, ctx: Ctx = Depends(get_ctx)):
    return onboarding.verify_otp(ctx, courier_id, code=body.code)


@router.post("/couriers/{courier_id}/onboarding/consent", tags=["Onboarding"])
def onboarding_consent(courier_id: str, body: ConsentIn, ctx: Ctx = Depends(get_ctx)):
    result = onboarding.give_consent(ctx, courier_id, accepted=body.accepted)
    c = get_courier(ctx.session, courier_id)
    glovo.send_unsent(ctx, c.platform_courier_id)  # the platform starts confirming shifts once consent exists
    return result


@router.get("/couriers/{courier_id}/split", tags=["Courier"])
def get_split(courier_id: str, ctx: Ctx = Depends(get_ctx)):
    return onboarding.split_settings(ctx, courier_id)


@router.put("/couriers/{courier_id}/split", tags=["Courier"])
def put_split(courier_id: str, body: SplitIn, ctx: Ctx = Depends(get_ctx)):
    return onboarding.set_split(ctx, courier_id, savings_bps=body.savings_bps)


@router.post("/couriers/{courier_id}/unlock", tags=["Courier"], summary="Mock PIN / biometric step before balances")
def unlock(courier_id: str, body: UnlockIn, ctx: Ctx = Depends(get_ctx)):
    return demo.unlock(ctx, courier_id, method=body.method, pin=body.pin)


# ------------------------------------------------------------------ courier: money (requires unlock)

@router.get("/couriers/{courier_id}/wallet", tags=["Courier"], dependencies=[Depends(unlocked)])
def get_wallet(courier_id: str, ctx: Ctx = Depends(get_ctx)):
    return wallet.wallet(ctx, courier_id)


@router.post("/couriers/{courier_id}/payouts", tags=["Courier"], dependencies=[Depends(unlocked)],
             summary="Get paid now (Khlass Daba)")
def claim(courier_id: str, body: ClaimIn, ctx: Ctx = Depends(get_ctx)):
    return payouts.claim_payout(ctx, courier_id, body.shift_id)


@router.get("/couriers/{courier_id}/payouts/{payout_id}", tags=["Courier"], dependencies=[Depends(unlocked)])
def get_payout(courier_id: str, payout_id: int, ctx: Ctx = Depends(get_ctx)):
    return payouts.get_payout(ctx, courier_id, payout_id)


@router.get("/couriers/{courier_id}/declaration", tags=["Courier"], dependencies=[Depends(unlocked)])
def get_declaration(courier_id: str, ctx: Ctx = Depends(get_ctx)):
    return {"declaration": declarations.current_declaration(ctx, courier_id)}


@router.post("/couriers/{courier_id}/declarations/{year}/{quarter}/confirm", tags=["Courier"], dependencies=[Depends(unlocked)])
def confirm_declaration(courier_id: str, year: int, quarter: int, ctx: Ctx = Depends(get_ctx)):
    return declarations.confirm(ctx, courier_id, year, quarter)


@router.post("/couriers/{courier_id}/declarations/{year}/{quarter}/pay", tags=["Courier"], dependencies=[Depends(unlocked)],
             summary="Pay on the official portal with the CIH card (mocked)")
def pay_declaration(courier_id: str, year: int, quarter: int, ctx: Ctx = Depends(get_ctx)):
    return declarations.pay(ctx, courier_id, year, quarter)


@router.get("/couriers/{courier_id}/guard", tags=["Courier"], dependencies=[Depends(unlocked)])
def get_guard(courier_id: str, ctx: Ctx = Depends(get_ctx)):
    return wallet.guard_view(ctx, courier_id)
