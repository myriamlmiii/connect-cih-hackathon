"""Unit tests for the pure money logic: netting, split, tax, 80k guard."""
from datetime import date

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from domain.guard import CROSSED, LEARNING, SAFE, WILL_CROSS, project, reserve_for_shift
from domain.money import apply_bps_floor, mad, parse_mad, to_mad_str
from domain.netting import net_shift, portion_above_threshold, taxable_portion, withholding_for_shift
from domain.rules import load_rules
from domain.split import SplitInputs, cumulative_target, outstanding, split_payout
from domain.tax import cnss_target, declaration_deadline, declaration_figures, quarter_bounds, quarter_of

RULES = load_rules()


# ---------- money ----------

def test_money_parsing_and_formatting():
    assert mad(312) == 31200
    assert mad("312.50") == 31250
    assert parse_mad("0.01") == 1
    assert to_mad_str(31250) == "312.50"
    assert to_mad_str(-5) == "-0.05"
    with pytest.raises(ValueError):
        parse_mad("1.005")
    with pytest.raises(ValueError):
        parse_mad("abc")


def test_bps_floor_never_overallocates():
    assert apply_bps_floor(31200, 100) == 312  # 1% of 312.00 = 3.12
    assert apply_bps_floor(99, 100) == 0
    with pytest.raises(ValueError):
        apply_bps_floor(-1, 100)


# ---------- netting ----------

def test_netting_no_cash_pays_full_earnings():
    r = net_shift(mad(312), 0)
    assert r.advance == mad(312) and r.owed_to_platform == 0


def test_netting_subtracts_customer_cash_held():
    r = net_shift(mad(312), mad(200))
    assert r.advance == mad(112)
    assert not r.is_owed


def test_netting_negative_means_owed_to_platform():
    r = net_shift(mad(150), mad(200))
    assert r.advance == 0
    assert r.owed_to_platform == mad(50)
    assert r.is_owed


def test_netting_includes_client_withholding():
    r = net_shift(mad(300), mad(100), withholding=mad(30))
    assert r.advance == mad(170)


def test_netting_rejects_floats_and_negatives():
    with pytest.raises(TypeError):
        net_shift(312.0, 0)  # type: ignore[arg-type]
    with pytest.raises(ValueError):
        net_shift(-1, 0)


def test_threshold_portions():
    threshold = mad(80_000)
    # entirely below
    assert portion_above_threshold(mad(70_000), mad(300), threshold) == 0
    # straddling: 79,900 + 300 -> 200 above
    assert portion_above_threshold(mad(79_900), mad(300), threshold) == mad(200)
    assert taxable_portion(mad(79_900), mad(300), threshold) == mad(100)
    # 30% withheld on the 200 above the line
    assert withholding_for_shift(mad(79_900), mad(300), threshold, 3000) == mad(60)
    # already above
    assert portion_above_threshold(mad(85_000), mad(300), threshold) == mad(300)


# ---------- split ----------

def test_split_day_one_demo_numbers():
    tax_due = cumulative_target(mad(312), 100)  # 3.12
    cnss_due = cumulative_target(mad(312), RULES.cnss.percent_bps)
    a = split_payout(SplitInputs(advance=mad(312), tax_due=tax_due, cnss_due=cnss_due, savings_bps=1000))
    assert a.tax == 312
    assert a.cnss == 624
    remaining = mad(312) - 312 - 624
    assert a.savings == remaining * 1000 // 10_000
    assert a.total == mad(312)


def test_split_cash_day_still_accrues_tax_on_full_earnings():
    # Day 2: earned 312 but only 112 advanced. Tax is due on 312 cumulative turnover.
    target_after_day2 = cumulative_target(mad(624), 100)
    reserved_after_day1 = cumulative_target(mad(312), 100)
    a = split_payout(SplitInputs(advance=mad(112), tax_due=outstanding(target_after_day2, reserved_after_day1),
                                 cnss_due=0, savings_bps=1000))
    assert a.tax == 312
    assert a.total == mad(112)


def test_split_caps_each_step_when_advance_is_small():
    a = split_payout(SplitInputs(advance=500, tax_due=400, cnss_due=400, repayment_due=400, guard_due=400, savings_bps=1000))
    assert (a.tax, a.cnss, a.repayment, a.guard, a.savings, a.spend) == (400, 100, 0, 0, 0, 0)


def test_split_zero_advance_allocates_nothing():
    a = split_payout(SplitInputs(advance=0, tax_due=500, cnss_due=500, savings_bps=1000))
    assert a.total == 0


def test_cumulative_tax_pot_equals_quarter_tax_to_the_centime():
    # Many uneven shifts: the pot built by catch-up equals floor(total × 1%) exactly.
    shifts = [mad("312.37"), mad("187.11"), mad("401.99"), mad("95.55"), mad("250.01")] * 13
    reserved = 0
    turnover = 0
    for e in shifts:
        turnover += e
        due = outstanding(cumulative_target(turnover, 100), reserved)
        a = split_payout(SplitInputs(advance=e, tax_due=due, cnss_due=0, savings_bps=0))
        reserved += a.tax
    assert reserved == apply_bps_floor(turnover, 100)


@settings(max_examples=2000, deadline=None)
@given(
    advance=st.integers(min_value=0, max_value=10_000_000),
    tax_due=st.integers(min_value=0, max_value=1_000_000),
    cnss_due=st.integers(min_value=0, max_value=1_000_000),
    repayment_due=st.integers(min_value=0, max_value=1_000_000),
    guard_due=st.integers(min_value=0, max_value=1_000_000),
    savings_bps=st.integers(min_value=0, max_value=10_000),
)
def test_split_invariant_parts_sum_to_advance(advance, tax_due, cnss_due, repayment_due, guard_due, savings_bps):
    a = split_payout(SplitInputs(advance, tax_due, cnss_due, repayment_due, guard_due, savings_bps))
    assert a.total == advance
    assert min(a.as_dict().values()) >= 0
    assert a.tax <= tax_due and a.cnss <= cnss_due and a.repayment <= repayment_due and a.guard <= guard_due


def test_split_rejects_bad_inputs():
    with pytest.raises(ValueError):
        split_payout(SplitInputs(advance=-1, tax_due=0, cnss_due=0))
    with pytest.raises(ValueError):
        split_payout(SplitInputs(advance=10, tax_due=0, cnss_due=0, savings_bps=10_001))


# ---------- tax and declaration ----------

def test_quarter_helpers():
    assert quarter_of(date(2027, 3, 31)) == 1
    assert quarter_of(date(2027, 4, 1)) == 2
    assert quarter_bounds(2027, 1) == (date(2027, 1, 1), date(2027, 3, 31))
    assert declaration_deadline(2027, 1) == date(2027, 4, 30)
    assert declaration_deadline(2027, 4) == date(2028, 1, 31)


def test_declaration_demo_figures():
    d = declaration_figures(2027, 1, mad(21_000), mad(21_000), RULES.tax_rate_bps("services"))
    assert d.tax_due == mad(210)


def test_declaration_excludes_withheld_turnover_from_base():
    d = declaration_figures(2027, 4, mad(25_000), mad(20_000), 100)
    assert d.tax_due == mad(200)


def test_commerce_rate():
    assert RULES.tax_rate_bps("commerce") == 50
    with pytest.raises(ValueError):
        RULES.tax_rate_bps("unknown")


def test_cnss_targets_both_modes():
    assert cnss_target(RULES, mad(1000), 1) == apply_bps_floor(mad(1000), RULES.cnss.percent_bps)
    from dataclasses import replace

    fixed = replace(RULES, cnss=replace(RULES.cnss, mode="fixed_monthly", fixed_monthly_centimes=mad(100)))
    assert cnss_target(fixed, mad(5000), 3) == mad(300)


# ---------- 80k guard ----------

def test_guard_learning_before_minimum_history():
    p = project(RULES, today=date(2027, 2, 1), first_activity=date(2027, 1, 4), ytd_turnover=mad(6_000), tax_rate_bps=100)
    assert p.status == LEARNING
    assert p.reserve_target == 0


def test_guard_projects_crossing_for_the_demo_courier():
    # Q1 2027: 21,000 MAD from 4 Jan to 31 Mar (87 days observed)
    p = project(RULES, today=date(2027, 3, 31), first_activity=date(2027, 1, 4), ytd_turnover=mad(21_000), tax_rate_bps=100)
    assert p.status == WILL_CROSS
    assert p.days_observed == 87
    assert p.projected_annual > RULES.threshold_per_client_annual
    assert date(2027, 11, 15) <= p.crossing_date <= date(2027, 12, 31)
    # reserve = excess × (30% − 1%)
    assert p.reserve_target == apply_bps_floor(p.projected_excess, 2900)


def test_guard_safe_when_projection_stays_under():
    p = project(RULES, today=date(2027, 6, 30), first_activity=date(2027, 1, 4), ytd_turnover=mad(30_000), tax_rate_bps=100)
    assert p.status == SAFE and p.crossing_date is None


def test_guard_crossed():
    p = project(RULES, today=date(2027, 12, 10), first_activity=date(2027, 1, 4), ytd_turnover=mad(80_500), tax_rate_bps=100)
    assert p.status == CROSSED


def test_guard_reserve_is_pro_rata_and_capped():
    p = project(RULES, today=date(2027, 3, 31), first_activity=date(2027, 1, 4), ytd_turnover=mad(21_000), tax_rate_bps=100)
    r = reserve_for_shift(p, reserved_so_far=0, earnings=mad(300))
    expected = p.reserve_target * mad(300) // (RULES.threshold_per_client_annual - mad(21_000))
    assert r == expected
    assert reserve_for_shift(p, reserved_so_far=p.reserve_target, earnings=mad(300)) == 0
    assert reserve_for_shift(p, reserved_so_far=0, earnings=0) == 0
