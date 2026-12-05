"""80k Guard: project when one-client turnover will cross the annual threshold and provision for it.

It provisions and complies. It warns early, explains that the client will withhold at source beyond the
threshold, and sets money aside so income does not drop suddenly. It never suggests avoiding the rule.
"""
from __future__ import annotations

import calendar
from dataclasses import dataclass
from datetime import date, timedelta

from .money import Centimes, apply_bps_floor
from .rules import Rules

LEARNING = "learning"  # not enough history to project
SAFE = "safe"  # projected to stay under the threshold this year
WILL_CROSS = "will_cross"
CROSSED = "crossed"


@dataclass(frozen=True)
class GuardProjection:
    status: str
    year: int
    ytd_turnover: Centimes
    threshold: Centimes
    days_observed: int
    projected_annual: Centimes | None
    crossing_date: date | None
    projected_excess: Centimes
    reserve_target: Centimes  # income the client will withhold beyond the 1% regime, to provision
    withholding_rate_bps: int
    tax_rate_bps: int


def _days_in_year(year: int) -> int:
    return 366 if calendar.isleap(year) else 365


def project(rules: Rules, *, today: date, first_activity: date, ytd_turnover: Centimes, tax_rate_bps: int) -> GuardProjection:
    """Linear projection from the observed daily rate since the first activity of the year (integer maths)."""
    year = today.year
    start = max(first_activity, date(year, 1, 1))
    days_observed = (today - start).days + 1
    threshold = rules.threshold_per_client_annual
    base = dict(
        year=year,
        ytd_turnover=ytd_turnover,
        threshold=threshold,
        days_observed=max(days_observed, 0),
        withholding_rate_bps=rules.withholding_rate_bps,
        tax_rate_bps=tax_rate_bps,
    )
    if ytd_turnover >= threshold:
        return GuardProjection(status=CROSSED, projected_annual=ytd_turnover, crossing_date=None,
                               projected_excess=ytd_turnover - threshold, reserve_target=0, **base)
    if days_observed < rules.guard_min_history_days or ytd_turnover <= 0:
        return GuardProjection(status=LEARNING, projected_annual=None, crossing_date=None,
                               projected_excess=0, reserve_target=0, **base)

    remaining_days = (date(year, 12, 31) - today).days
    projected_annual = ytd_turnover + (ytd_turnover * remaining_days) // days_observed
    if projected_annual <= threshold:
        return GuardProjection(status=SAFE, projected_annual=projected_annual, crossing_date=None,
                               projected_excess=0, reserve_target=0, **base)

    # days after today until the threshold is reached: ceil((threshold − ytd) × days_observed / ytd)
    gap = threshold - ytd_turnover
    days_to_cross = -(-gap * days_observed // ytd_turnover)
    crossing = today + timedelta(days=days_to_cross)
    excess = projected_annual - threshold
    extra_bps = max(rules.withholding_rate_bps - tax_rate_bps, 0)
    return GuardProjection(status=WILL_CROSS, projected_annual=projected_annual, crossing_date=crossing,
                           projected_excess=excess, reserve_target=apply_bps_floor(excess, extra_bps), **base)


def reserve_for_shift(projection: GuardProjection, *, reserved_so_far: Centimes, earnings: Centimes) -> Centimes:
    """Share of the remaining provision to set aside from this shift, pro rata to the turnover left before crossing."""
    if projection.status != WILL_CROSS or earnings <= 0:
        return 0
    remaining = max(projection.reserve_target - reserved_so_far, 0)
    if remaining == 0:
        return 0
    room = max(projection.threshold - projection.ytd_turnover, earnings)
    return min(remaining, (remaining * earnings) // room)
