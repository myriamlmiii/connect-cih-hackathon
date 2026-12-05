"""Embedded onboarding: identity check (mock eKYC), OTP, CIH account, consent, split settings."""
from __future__ import annotations

from .common import Ctx, KhlassError, get_courier, today

DEMO_OTP_LENGTH = 6


def submit_identity(ctx: Ctx, courier_id: str, *, cnie_captured: bool, selfie_captured: bool) -> dict:
    c = get_courier(ctx.session, courier_id)
    if not (cnie_captured and selfie_captured):
        raise KhlassError("KYC_INCOMPLETE", "Both the CNIE photo and the selfie are required", 422)
    if c.status == "invited":
        c.status = "identity_checked"
        ctx.session.add(c)
        ctx.session.commit()
    return {"status": c.status, "match": "verified"}


def verify_otp(ctx: Ctx, courier_id: str, *, code: str) -> dict:
    """Mock OTP: any 6-digit code is accepted. Opens the CIH customer and account (idempotent)."""
    c = get_courier(ctx.session, courier_id)
    if c.status == "invited":
        raise KhlassError("KYC_REQUIRED", "Identity check must be completed first", 409)
    if not (code.isdigit() and len(code) == DEMO_OTP_LENGTH):
        raise KhlassError("OTP_INVALID", "Enter the 6-digit code sent by SMS", 422)
    if not c.cih_account_id:
        customer = ctx.cih.create_customer(
            first_name=c.first_name, last_name=c.last_name, national_id=c.national_id, phone=c.phone,
            kyc_evidence={"cnie_photo": "mock://cnie-front.jpg", "selfie": "mock://selfie.jpg",
                          "otp": "verified", "identity_provider": "DGSN trust platform (mocked)"})
        account = ctx.cih.create_account(customer_id=customer.customer_id)
        c.cih_customer_id = customer.customer_id
        c.cih_account_id = account.account_id
        c.rib = account.rib
        if c.status == "identity_checked":
            c.status = "account_open"
        ctx.session.add(c)
        ctx.session.commit()
    return {"status": c.status, "account_id": c.cih_account_id, "rib": c.rib}


def give_consent(ctx: Ctx, courier_id: str, *, accepted: bool) -> dict:
    c = get_courier(ctx.session, courier_id)
    if not c.cih_account_id:
        raise KhlassError("ACCOUNT_REQUIRED", "Open the CIH account before giving consent", 409)
    if not accepted:
        raise KhlassError("CONSENT_DECLINED", "Khlass needs your consent to receive your earnings from the platform", 422)
    if c.status != "consented":
        c.status = "consented"
        c.consent_on = today(ctx.session)
        ctx.session.add(c)
        ctx.session.commit()
    return {"status": c.status, "consent_on": c.consent_on.isoformat()}


def set_split(ctx: Ctx, courier_id: str, *, savings_bps: int) -> dict:
    c = get_courier(ctx.session, courier_id)
    r = ctx.rules
    if not r.savings_min_bps <= savings_bps <= r.savings_max_bps:
        raise KhlassError("SAVINGS_OUT_OF_RANGE",
                          f"Savings must be between {r.savings_min_bps // 100}% and {r.savings_max_bps // 100}%", 422)
    if savings_bps % 100:
        raise KhlassError("SAVINGS_STEP", "Savings is set in whole percent", 422)
    c.savings_bps = savings_bps
    c.split_configured = True
    ctx.session.add(c)
    ctx.session.commit()
    return split_settings(ctx, courier_id)


def split_settings(ctx: Ctx, courier_id: str) -> dict:
    c = get_courier(ctx.session, courier_id)
    r = ctx.rules
    return {
        "tax_rate_bps": r.tax_rate_bps(c.activity),
        "activity": c.activity,
        "cnss_mode": r.cnss.mode,
        "cnss_rate_bps": r.cnss.percent_bps if r.cnss.mode == "percent" else None,
        "cnss_fixed_monthly": r.cnss.fixed_monthly_centimes if r.cnss.mode == "fixed_monthly" else None,
        "cnss_provisional": r.cnss.provisional,
        "savings_bps": c.savings_bps,
        "savings_min_bps": r.savings_min_bps,
        "savings_max_bps": r.savings_max_bps,
        "split_configured": c.split_configured,
    }
