import pytest
from fastapi.testclient import TestClient

from store import db


@pytest.fixture()
def client(tmp_path):
    # a file database, like the real server: concurrent requests get their own connections
    db.set_engine(db.make_engine(f"sqlite:///{(tmp_path / 'khlass-test.db').as_posix()}"))
    from main import create_app
    from settings import Settings

    app = create_app(Settings(cih_mode="inprocess", platform_webhook_secret="test-secret"))
    with TestClient(app) as c:
        yield c


@pytest.fixture()
def onboarded(client):
    """Youssef onboarded, consented, split set, unlocked. Returns (client, headers)."""
    cid = "youssef"
    assert client.post(f"/couriers/{cid}/onboarding/identity", json={"cnie_captured": True, "selfie_captured": True}).status_code == 200
    assert client.post(f"/couriers/{cid}/onboarding/otp", json={"code": "482913"}).status_code == 200
    assert client.post(f"/couriers/{cid}/onboarding/consent", json={"accepted": True}).status_code == 200
    assert client.put(f"/couriers/{cid}/split", json={"savings_bps": 1000}).status_code == 200
    token = client.post(f"/couriers/{cid}/unlock", json={"method": "biometric"}).json()["token"]
    return client, {"X-Khlass-Session": token}
