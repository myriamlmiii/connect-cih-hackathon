"""Money primitives. Every amount in the backend is an int of centimes (1 MAD = 100 centimes).

Floats are never used for money. Rates are basis points (100 bps = 1%).
"""
from __future__ import annotations

from decimal import ROUND_HALF_UP, Decimal, InvalidOperation

Centimes = int
BPS_DENOMINATOR = 10_000


def mad(amount: str | int) -> Centimes:
    """Build centimes from a MAD amount written as text or whole dirhams: mad("312.50") -> 31250."""
    if isinstance(amount, bool):
        raise TypeError("bool is not an amount")
    if isinstance(amount, int):
        return amount * 100
    return parse_mad(amount)


def parse_mad(text: str) -> Centimes:
    """Parse a decimal MAD string (as sent on the wire) into centimes. Rejects more than 2 decimals."""
    try:
        value = Decimal(str(text).strip())
    except InvalidOperation as exc:  # pragma: no cover - message path
        raise ValueError(f"not a MAD amount: {text!r}") from exc
    if not value.is_finite():
        raise ValueError(f"not a MAD amount: {text!r}")
    cents = value * 100
    if cents != cents.to_integral_value():
        raise ValueError(f"more than 2 decimals: {text!r}")
    return int(cents)


def to_mad_str(centimes: Centimes) -> str:
    """Format centimes as a wire decimal string: 31250 -> "312.50"."""
    sign = "-" if centimes < 0 else ""
    c = abs(centimes)
    return f"{sign}{c // 100}.{c % 100:02d}"


def apply_bps_floor(amount: Centimes, bps: int) -> Centimes:
    """amount × bps / 10 000, rounded down to the centime (never over-allocates)."""
    if amount < 0 or bps < 0:
        raise ValueError("amount and bps must be non-negative")
    return (amount * bps) // BPS_DENOMINATOR


def apply_bps_round(amount: Centimes, bps: int) -> Centimes:
    """amount × bps / 10 000, rounded half up (used for displayed totals such as a loan fee)."""
    if amount < 0 or bps < 0:
        raise ValueError("amount and bps must be non-negative")
    return int((Decimal(amount) * bps / BPS_DENOMINATOR).quantize(Decimal(1), rounding=ROUND_HALF_UP))
