"""Platform webhook security: HMAC-SHA256 over the raw body, shared secret per platform."""
from __future__ import annotations

import hashlib
import hmac

SIGNATURE_HEADER = "X-Glovo-Signature"


def sign(secret: str, body: bytes) -> str:
    return "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()


def verify(secret: str, body: bytes, signature: str | None) -> bool:
    if not signature:
        return False
    return hmac.compare_digest(sign(secret, body), signature.strip())
