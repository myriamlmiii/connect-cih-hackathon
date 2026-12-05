"""Auto-entrepreneur quarterly declaration and CNSS targets."""
from __future__ import annotations

import calendar
from dataclasses import dataclass
from datetime import date

from .money import Centimes, apply_bps_floor
from .rules import Rules


def quarter_of(d: date) -> int:
    return (d.month - 1) // 3 + 1


def quarter_bounds(year: int, quarter: int) -> tuple[date, date]:
    if quarter not in (1, 2, 3, 4):
        raise ValueError("quarter must be 1..4")
    start_month = 3 * (quarter - 1) + 1
    end_month = start_month + 2
    return date(year, start_month, 1), date(year, end_month, calendar.monthrange(year, end_month)[1])


def declaration_deadline(year: int, quarter: int) -> date:
    """Declare and pay before the end of the month following the quarter."""
    _, end = quarter_bounds(year, quarter)
    month = end.month + 1
    y = year + (1 if month == 13 else 0)
    month = 1 if month == 13 else month
    return date(y, month, calendar.monthrange(y, month)[1])


@dataclass(frozen=True)
class DeclarationFigures:
    year: int
    quarter: int
    turnover: Centimes  # all confirmed earnings in the quarter
    taxable_turnover: Centimes  # part under the 1% regime (excludes what the client withheld at source)
    tax_rate_bps: int
    tax_due: Centimes
    deadline: date


def declaration_figures(year: int, quarter: int, turnover: Centimes, taxable_turnover: Centimes, tax_rate_bps: int) -> DeclarationFigures:
    if taxable_turnover > turnover or turnover < 0 or taxable_turnover < 0:
        raise ValueError("invalid turnover figures")
    return DeclarationFigures(
        year=year,
        quarter=quarter,
        turnover=turnover,
        taxable_turnover=taxable_turnover,
        tax_rate_bps=tax_rate_bps,
        tax_due=apply_bps_floor(taxable_turnover, tax_rate_bps),
        deadline=declaration_deadline(year, quarter),
    )


def cnss_target(rules: Rules, lifetime_turnover: Centimes, months_active: int) -> Centimes:
    """Cumulative CNSS/AMO amount that should be reserved so far."""
    if rules.cnss.mode == "percent":
        return apply_bps_floor(lifetime_turnover, rules.cnss.percent_bps)
    return rules.cnss.fixed_monthly_centimes * max(months_active, 0)
