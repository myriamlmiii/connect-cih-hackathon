"""Smart Split: the waterfall that sorts every advance into pots.

Order (each step capped at what is left):
  1. tax pot        cumulative catch-up to floor(taxable turnover × tax rate)
  2. CNSS/AMO pot   cumulative catch-up to the CNSS target
  3. repayment      the advance instalment (Phase 2), already computed by the caller
  4. 80k reserve    the Guard's provision for this payout
  5. savings        savings_bps of what is left
  6. spend          the remainder
Invariant: the parts always sum exactly to the advance.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass

from .money import Centimes, apply_bps_floor

POTS = ("tax", "cnss", "repayment", "guard", "savings", "spend")


@dataclass(frozen=True)
class SplitInputs:
    advance: Centimes
    tax_due: Centimes  # outstanding tax to reserve (target − already reserved), >= 0
    cnss_due: Centimes  # outstanding CNSS to reserve, >= 0
    repayment_due: Centimes = 0
    guard_due: Centimes = 0
    savings_bps: int = 0


@dataclass(frozen=True)
class Allocation:
    tax: Centimes
    cnss: Centimes
    repayment: Centimes
    guard: Centimes
    savings: Centimes
    spend: Centimes

    @property
    def total(self) -> Centimes:
        return self.tax + self.cnss + self.repayment + self.guard + self.savings + self.spend

    def as_dict(self) -> dict[str, Centimes]:
        return asdict(self)


def split_payout(inp: SplitInputs) -> Allocation:
    if inp.advance < 0:
        raise ValueError("advance must be >= 0")
    for name in ("tax_due", "cnss_due", "repayment_due", "guard_due"):
        if getattr(inp, name) < 0:
            raise ValueError(f"{name} must be >= 0")
    if not 0 <= inp.savings_bps <= 10_000:
        raise ValueError("savings_bps must be between 0 and 10000")

    left = inp.advance
    tax = min(inp.tax_due, left)
    left -= tax
    cnss = min(inp.cnss_due, left)
    left -= cnss
    repayment = min(inp.repayment_due, left)
    left -= repayment
    guard = min(inp.guard_due, left)
    left -= guard
    savings = apply_bps_floor(left, inp.savings_bps)
    spend = left - savings
    alloc = Allocation(tax=tax, cnss=cnss, repayment=repayment, guard=guard, savings=savings, spend=spend)
    assert alloc.total == inp.advance  # invariant, also covered by tests
    return alloc


def cumulative_target(base: Centimes, rate_bps: int) -> Centimes:
    """floor(base × rate): reserving against the lifetime base keeps the pot exact to the centime."""
    return apply_bps_floor(base, rate_bps)


def outstanding(target: Centimes, already_reserved: Centimes) -> Centimes:
    return max(target - already_reserved, 0)
