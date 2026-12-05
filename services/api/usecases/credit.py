"""Advance repayment hooks. Phase 1: no loans exist yet, so nothing is due.

Phase 2 replaces these with the Sofac advance: 8% of each payout, capped at the outstanding balance,
paused while an early warning is active.
"""
from __future__ import annotations

from store.models import Courier, Shift

from .common import Ctx


def repayment_due(ctx: Ctx, courier: Courier, shift: Shift) -> int:
    return 0


def collect_repayment(ctx: Ctx, courier: Courier, shift: Shift, amount: int) -> None:
    return None
