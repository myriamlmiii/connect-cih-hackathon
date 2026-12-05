"""Khlass Daba netting: CIH only advances what the platform really owes the courier."""
from __future__ import annotations

from dataclasses import dataclass

from .money import Centimes, apply_bps_floor


@dataclass(frozen=True)
class NettingResult:
    earnings: Centimes
    customer_cash_held: Centimes
    withholding: Centimes
    advance: Centimes  # what CIH pays tonight
    owed_to_platform: Centimes  # > 0 only when cash held exceeds what the platform owes

    @property
    def is_owed(self) -> bool:
        return self.owed_to_platform > 0


def net_shift(earnings: Centimes, customer_cash_held: Centimes, withholding: Centimes = 0) -> NettingResult:
    """advance = earnings − customer cash held − client withholding; never negative.

    The platform keeps its own cash process: if the courier holds more customer cash than he earned,
    the advance is 0 and the difference is shown as owed to the platform (Khlass never collects it).
    """
    for name, value in (("earnings", earnings), ("customer_cash_held", customer_cash_held), ("withholding", withholding)):
        if not isinstance(value, int) or isinstance(value, bool):
            raise TypeError(f"{name} must be int centimes")
        if value < 0:
            raise ValueError(f"{name} must be >= 0")
    if withholding > earnings:
        raise ValueError("withholding cannot exceed earnings")
    raw = earnings - customer_cash_held - withholding
    return NettingResult(
        earnings=earnings,
        customer_cash_held=customer_cash_held,
        withholding=withholding,
        advance=max(raw, 0),
        owed_to_platform=max(-raw, 0),
    )


def portion_above_threshold(ytd_before: Centimes, earnings: Centimes, threshold: Centimes) -> Centimes:
    """Part of this shift's earnings that falls beyond the per-client annual threshold."""
    if ytd_before < 0 or earnings < 0:
        raise ValueError("amounts must be >= 0")
    room = max(threshold - ytd_before, 0)
    return max(earnings - room, 0)


def withholding_for_shift(ytd_before: Centimes, earnings: Centimes, threshold: Centimes, rate_bps: int) -> Centimes:
    """Withholding the client applies at source on the part of this shift above the threshold."""
    return apply_bps_floor(portion_above_threshold(ytd_before, earnings, threshold), rate_bps)


def taxable_portion(ytd_before: Centimes, earnings: Centimes, threshold: Centimes) -> Centimes:
    """Part of this shift subject to the 1% / 0.5% regime (the excess is withheld at source instead)."""
    return earnings - portion_above_threshold(ytd_before, earnings, threshold)
