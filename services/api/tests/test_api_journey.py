"""End-to-end API tests for the Phase 1 demo journey (screens 1–7)."""
import json
from datetime import datetime

from integration.platform_webhook import sign

CID = "youssef"
PID = "GLV-4521"


def wallet(c, h):
    r = c.get(f"/couriers/{CID}/wallet", headers=h)
    assert r.status_code == 200, r.text
    return r.json()


def test_reset_state_is_the_scripted_monday(client):
    s = client.get("/demo/state").json()
    assert s["today"] == "2027-01-04" and s["status"] == "invited"
    today = client.get(f"/sim/glovo/couriers/{PID}/today").json()
    assert today["earnings"] == 31200 and today["shift_done"]


def test_onboarding_opens_a_cih_account_and_needs_steps_in_order(client):
    r = client.post(f"/couriers/{CID}/onboarding/otp", json={"code": "123456"})
    assert r.status_code == 409 and r.json()["code"] == "KYC_REQUIRED"
    client.post(f"/couriers/{CID}/onboarding/identity", json={"cnie_captured": True, "selfie_captured": True})
    assert client.post(f"/couriers/{CID}/onboarding/otp", json={"code": "12"}).status_code == 422
    r = client.post(f"/couriers/{CID}/onboarding/otp", json={"code": "123456"}).json()
    assert r["account_id"].startswith("ACC-") and r["rib"].startswith("230") and len(r["rib"]) == 24
    # idempotent: a second OTP does not open a second account
    assert client.post(f"/couriers/{CID}/onboarding/otp", json={"code": "123456"}).json()["account_id"] == r["account_id"]


def test_day_one_payout_and_split(onboarded):
    c, h = onboarded
    w = wallet(c, h)
    assert w["balance"] == 0
    assert [s["advance"] for s in w["available"]] == [31200]
    p = c.post(f"/couriers/{CID}/payouts", json={"shift_id": w["available"][0]["shift_id"]}, headers=h).json()
    assert p["amount"] == 31200
    assert p["split"]["tax"] == 312 and p["split"]["cnss"] == 624
    assert sum(p["split"].values()) == 31200
    w = wallet(c, h)
    assert w["balance"] == 31200 and w["ledger_matches_bank"] and w["available"] == []
    # claiming again is idempotent (same payout, no second transfer)
    again = c.post(f"/couriers/{CID}/payouts", json={"shift_id": p["shift_id"]}, headers=h).json()
    assert again["payout_id"] == p["payout_id"]
    assert wallet(c, h)["balance"] == 31200


def test_day_two_customer_cash_is_netted(onboarded):
    c, h = onboarded
    first = wallet(c, h)["available"][0]["shift_id"]
    c.post(f"/couriers/{CID}/payouts", json={"shift_id": first}, headers=h)
    r = c.post("/presenter/shift-with-cash").json()
    assert r["result"] == {"date": "2027-01-05", "earnings": 31200, "customer_cash_held": 20000}
    w = wallet(c, h)
    shift = w["available"][0]
    assert shift["earnings"] == 31200 and shift["customer_cash_held"] == 20000 and shift["advance"] == 11200
    p = c.post(f"/couriers/{CID}/payouts", json={"shift_id": shift["shift_id"]}, headers=h).json()
    assert p["amount"] == 11200
    assert p["split"]["tax"] == 312  # tax accrues on the full 312 earned
    w = wallet(c, h)
    assert w["balance"] == 31200 + 11200 and w["ledger_matches_bank"]
    assert w["pots"]["tax"] == 624


def test_privacy_balances_need_unlock_and_platform_sees_only_status(onboarded):
    c, h = onboarded
    assert c.get(f"/couriers/{CID}/wallet").status_code == 401
    assert c.get(f"/couriers/{CID}/wallet", headers={"X-Khlass-Session": "forged"}).status_code == 401
    assert c.post(f"/couriers/{CID}/unlock", json={"method": "pin", "pin": "0000"}).status_code == 401
    st = c.get(f"/platform/couriers/{PID}/khlass-status").json()
    assert set(st) == {"enrolled", "last_payout_sent_on"} and st["enrolled"] is True


def _webhook(c, payload, secret="test-secret"):
    body = json.dumps(payload).encode()
    return c.post("/platform/shifts", content=body,
                  headers={"Content-Type": "application/json", "X-Glovo-Signature": sign(secret, body)})


def _shift(shift_id="GLV-4521-20270106", earnings="250.00", cash="0.00"):
    return {"courier_id": PID, "shift_id": shift_id, "work_date": "2027-01-06", "orders": 12,
            "earnings": {"value": earnings, "currency": "MAD"}, "customer_cash_held": {"value": cash, "currency": "MAD"},
            "timestamp": datetime(2027, 1, 6, 22, 0).isoformat()}


def test_webhook_signature_idempotency_and_conflict(onboarded):
    c, _ = onboarded
    assert _webhook(c, _shift(), secret="wrong").status_code == 401
    r1 = _webhook(c, _shift())
    assert r1.status_code == 202 and r1.json()["advance"] == 25000
    r2 = _webhook(c, _shift())
    assert r2.status_code == 202 and r2.json() == r1.json()
    assert _webhook(c, _shift(earnings="260.00")).status_code == 409


def test_webhook_owed_to_platform_when_cash_exceeds_earnings(onboarded):
    c, h = onboarded
    r = _webhook(c, _shift(earnings="150.00", cash="200.00")).json()
    assert r["advance"] == 0 and r["owed_to_platform"] == 5000 and r["status"] == "no_advance"
    w = wallet(c, h)
    assert w["owed"][0]["owed_to_platform"] == 5000
    assert c.post(f"/couriers/{CID}/payouts", json={"shift_id": r["shift_id"]}, headers=h).status_code == 409


def test_webhook_rejected_without_consent(client):
    assert _webhook(client, _shift()).status_code == 409


def test_quarter_end_declaration_is_ready_and_already_saved(onboarded):
    c, h = onboarded
    c.post(f"/couriers/{CID}/payouts", json={"shift_id": wallet(c, h)["available"][0]["shift_id"]}, headers=h)
    c.post("/presenter/shift-with-cash")
    c.post(f"/couriers/{CID}/payouts", json={"shift_id": wallet(c, h)["available"][0]["shift_id"]}, headers=h)
    r = c.post("/presenter/quarter-end").json()
    assert r["state"]["today"] == "2027-03-31"
    w = wallet(c, h)
    assert w["ledger_matches_bank"]
    assert w["quarter"]["turnover"] == 2_100_000
    assert w["declaration_ready"] == {"year": 2027, "quarter": 1, "status": "draft", "tax_due": 21_000, "already_saved": True}
    d = c.get(f"/couriers/{CID}/declaration", headers=h).json()["declaration"]
    assert d["turnover"] == 2_100_000 and d["tax_due"] == 21_000 and d["already_saved"]
    assert d["tax_pot"] == 21_000 and d["deadline"] == "2027-04-30"
    assert 60 <= d["shifts"] <= 72
    # pay before confirm is refused
    assert c.post(f"/couriers/{CID}/declarations/2027/1/pay", headers=h).status_code == 409
    assert c.post(f"/couriers/{CID}/declarations/2027/1/confirm", headers=h).json()["status"] == "confirmed"
    before = wallet(c, h)["balance"]
    paid = c.post(f"/couriers/{CID}/declarations/2027/1/pay", headers=h).json()
    assert paid["status"] == "paid" and paid["payment_id"]
    w = wallet(c, h)
    assert w["balance"] == before - 21_000 and w["pots"]["tax"] == 0 and w["ledger_matches_bank"]
    assert w["declaration_ready"] is None


def test_guard_at_quarter_end_projects_crossing_and_provisions(onboarded):
    c, h = onboarded
    c.post("/presenter/quarter-end")
    g = c.get(f"/couriers/{CID}/guard", headers=h).json()
    assert g["status"] == "will_cross"
    assert g["crossing_date"] == "2027-12-01"
    assert g["reserve_target"] == 213_999
    assert 0 < g["reserved"] < g["reserve_target"]
    assert g["reserve_balance"] == g["reserved"]


def test_platform_settles_advances_weekly(onboarded):
    c, h = onboarded
    c.post("/presenter/quarter-end")
    from sqlmodel import Session, select

    from store.db import get_engine
    from store.models import Settlement, Shift

    with Session(get_engine()) as s:
        settlements = s.exec(select(Settlement)).all()
        unsettled = s.exec(select(Shift).where(Shift.status == "paid", Shift.settled == False)).all()  # noqa: E712
    assert len(settlements) >= 11
    assert all(x.amount > 0 for x in settlements)
    assert all(sh.work_date.isoformat() > "2027-03-21" for sh in unsettled)


def test_demo_is_deterministic(client):
    def run():
        client.post("/demo/reset")
        client.post("/couriers/youssef/onboarding/identity", json={"cnie_captured": True, "selfie_captured": True})
        client.post("/couriers/youssef/onboarding/otp", json={"code": "111111"})
        client.post("/couriers/youssef/onboarding/consent", json={"accepted": True})
        tok = client.post("/couriers/youssef/unlock", json={"method": "pin", "pin": "1234"}).json()["token"]
        client.post("/presenter/quarter-end")
        return client.get("/couriers/youssef/wallet", headers={"X-Khlass-Session": tok}).json()["pots"]

    assert run() == run()


def test_split_validation(client):
    assert client.put(f"/couriers/{CID}/split", json={"savings_bps": 5000}).status_code == 422
    assert client.put(f"/couriers/{CID}/split", json={"savings_bps": 1050}).status_code == 422
    assert client.put(f"/couriers/{CID}/split", json={"savings_bps": 1500}).json()["savings_bps"] == 1500


def test_quarter_end_pays_waiting_shifts_so_tax_is_exact(onboarded):
    # presenter skips "Get paid now" on day 1 and jumps straight to quarter end
    c, h = onboarded
    c.post("/presenter/quarter-end")
    w = wallet(c, h)
    assert w["available"] == []
    d = c.get(f"/couriers/{CID}/declaration", headers=h).json()["declaration"]
    assert d["turnover"] == 2_100_000 and d["tax_pot"] == 21_000 and d["already_saved"]


# ---------------- regressions from the Phase 1 independent review

def test_concurrent_claims_pay_once_and_keep_ledger_equal_to_bank(onboarded):
    from concurrent.futures import ThreadPoolExecutor

    c, h = onboarded
    sid = wallet(c, h)["available"][0]["shift_id"]
    with ThreadPoolExecutor(max_workers=6) as pool:
        results = list(pool.map(lambda _: c.post(f"/couriers/{CID}/payouts", json={"shift_id": sid}, headers=h), range(6)))
    assert all(r.status_code in (200, 409) for r in results)
    assert any(r.status_code == 200 for r in results)
    w = wallet(c, h)
    assert w["balance"] == 31200 and sum(w["pots"].values()) == 31200 and w["ledger_matches_bank"]
    assert w["pots"]["tax"] == 312


def test_declaration_cannot_be_confirmed_before_quarter_end(onboarded):
    c, h = onboarded
    r = c.post(f"/couriers/{CID}/declarations/2027/1/confirm", headers=h)
    assert r.status_code == 409 and r.json()["code"] == "NOT_READY"
    assert c.post(f"/couriers/{CID}/declarations/2027/1/pay", headers=h).status_code == 409
    c.post("/presenter/quarter-end")
    d = c.post(f"/couriers/{CID}/declarations/2027/1/confirm", headers=h).json()
    assert d["status"] == "confirmed" and d["tax_due"] == 21_000
    # a future quarter is refused too
    assert c.post(f"/couriers/{CID}/declarations/2027/2/confirm", headers=h).status_code == 409


def test_platform_withholding_excludes_the_withheld_part_from_the_1pct_base(onboarded):
    c, _ = onboarded
    payload = _shift(earnings="100.00")
    payload["withholding"] = {"value": "30.00", "currency": "MAD"}
    r = _webhook(c, payload).json()
    assert r["withholding"] == 3000 and r["advance"] == 7000
    from sqlmodel import Session, select

    from store.db import get_engine
    from store.models import Shift

    with Session(get_engine()) as s:
        sh = s.exec(select(Shift).where(Shift.shift_id == payload["shift_id"])).one()
    assert sh.taxable == 0  # 30.00 withheld at 30% covers the whole 100.00
    # a replay with a different withholding is a conflict
    payload["withholding"] = {"value": "10.00", "currency": "MAD"}
    assert _webhook(c, payload).status_code == 409


def test_ready_declaration_reports_when_tax_is_not_saved_yet(client):
    # quarter end pressed before Youssef joins: shifts exist, nothing has been paid out or saved
    client.post("/presenter/quarter-end")
    client.post(f"/couriers/{CID}/onboarding/identity", json={"cnie_captured": True, "selfie_captured": True})
    client.post(f"/couriers/{CID}/onboarding/otp", json={"code": "123456"})
    client.post(f"/couriers/{CID}/onboarding/consent", json={"accepted": True})
    tok = client.post(f"/couriers/{CID}/unlock", json={"method": "biometric"}).json()["token"]
    w = client.get(f"/couriers/{CID}/wallet", headers={"X-Khlass-Session": tok}).json()
    assert w["declaration_ready"]["already_saved"] is False
