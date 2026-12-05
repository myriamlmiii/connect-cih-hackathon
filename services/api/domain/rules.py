"""Business rules loaded from config/rules.json. Rates and thresholds are configuration, never code."""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

DEFAULT_RULES_PATH = Path(__file__).resolve().parents[3] / "config" / "rules.json"


@dataclass(frozen=True)
class CnssRule:
    mode: str  # "percent" | "fixed_monthly"
    percent_bps: int
    fixed_monthly_centimes: int
    provisional: bool


@dataclass(frozen=True)
class Rules:
    tax_rate_bps_by_activity: dict[str, int]
    cnss: CnssRule
    threshold_per_client_annual: int
    withholding_rate_bps: int
    guard_min_history_days: int
    savings_default_bps: int
    savings_min_bps: int
    savings_max_bps: int
    repayment_bps: int
    advance_first_limit: int
    advance_fee_bps: int
    advance_min_history_weeks: int
    early_warning_drop_bps: int
    early_warning_recent_weeks: int
    early_warning_baseline_weeks: int
    currency: str = field(default="MAD")

    def tax_rate_bps(self, activity: str) -> int:
        try:
            return self.tax_rate_bps_by_activity[activity]
        except KeyError as exc:
            raise ValueError(f"unknown activity type: {activity}") from exc


def load_rules(path: Path | str | None = None) -> Rules:
    raw = json.loads(Path(path or DEFAULT_RULES_PATH).read_text(encoding="utf-8"))
    cnss = raw["cnss"]
    if cnss["mode"] not in ("percent", "fixed_monthly"):
        raise ValueError(f"cnss.mode must be percent or fixed_monthly, got {cnss['mode']}")
    t80 = raw["threshold_80k"]
    sav = raw["savings"]
    adv = raw["advance"]
    ew = raw["early_warning"]
    return Rules(
        currency=raw.get("currency", "MAD"),
        tax_rate_bps_by_activity=dict(raw["tax"]["rate_bps_by_activity"]),
        cnss=CnssRule(
            mode=cnss["mode"],
            percent_bps=int(cnss.get("percent_bps", 0)),
            fixed_monthly_centimes=int(cnss.get("fixed_monthly_centimes", 0)),
            provisional=bool(cnss.get("provisional", True)),
        ),
        threshold_per_client_annual=int(t80["per_client_annual_centimes"]),
        withholding_rate_bps=int(t80["withholding_rate_bps"]),
        guard_min_history_days=int(t80["min_history_days"]),
        savings_default_bps=int(sav["default_bps"]),
        savings_min_bps=int(sav["min_bps"]),
        savings_max_bps=int(sav["max_bps"]),
        repayment_bps=int(adv["repayment_bps"]),
        advance_first_limit=int(adv["first_limit_centimes"]),
        advance_fee_bps=int(adv["fee_bps"]),
        advance_min_history_weeks=int(adv["min_history_weeks"]),
        early_warning_drop_bps=int(ew["drop_bps"]),
        early_warning_recent_weeks=int(ew["recent_weeks"]),
        early_warning_baseline_weeks=int(ew["baseline_weeks"]),
    )
