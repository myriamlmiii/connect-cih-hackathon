"use client";
/** Screen 3 — set the split. Tax and CNSS are automatic; the courier chooses savings. Preview uses tonight's earnings. */
import { Lock } from "lucide-react";
import { useRouter } from "@/lib/nav";
import { useEffect, useState } from "react";

import { KhlassScreen } from "@/components/khlass-screen";
import { SplitBar } from "@/components/split-bar";
import { ErrorView, Loading } from "@/components/state-views";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { DEMO_COURIER, partner } from "@/config/partner";
import { api, type GlovoToday, type SplitSettings } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";

import { POT_STYLE, type SplitKey } from "@/components/pots";

export default function SplitSetup() {
  const { t, money, pct } = useI18n();
  const router = useRouter();
  const settings = useApi<SplitSettings>(() => api.split(DEMO_COURIER));
  const today = useApi<GlovoToday>(() => api.glovoToday(partner.courierId));
  const [savings, setSavings] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);

  useEffect(() => {
    if (settings.data && savings === null) setSavings(settings.data.savings_bps);
  }, [settings.data, savings]);

  if (settings.error) return <KhlassScreen title={t("split.title")}><ErrorView error={settings.error} onRetry={settings.reload} /></KhlassScreen>;
  if (!settings.data || savings === null) return <KhlassScreen title={t("split.title")}><Loading /></KhlassScreen>;

  const s = settings.data;
  const example = today.data?.earnings || 31200;
  const tax = Math.floor((example * s.tax_rate_bps) / 10000);
  const cnss = s.cnss_mode === "percent" ? Math.floor((example * (s.cnss_rate_bps ?? 0)) / 10000) : 0;
  const rest = example - tax - cnss;
  const sav = Math.floor((rest * savings) / 10000);
  const spend = rest - sav;

  async function save() {
    setSaving(true);
    setSaveError(false);
    try {
      await api.saveSplit(DEMO_COURIER, savings!);
      router.push("/khlass");
    } catch {
      setSaveError(true);
      setSaving(false);
    }
  }

  const rows: { key: SplitKey; amount: number; rule: string; locked: boolean }[] = [
    { key: "tax", amount: tax, rule: t("split.taxRule", { rate: pct(s.tax_rate_bps) }), locked: true },
    { key: "cnss", amount: cnss, rule: s.cnss_provisional ? t("split.cnssRuleProvisional", { rate: pct(s.cnss_rate_bps ?? 0) }) : t("split.cnssRule", { rate: pct(s.cnss_rate_bps ?? 0) }), locked: true },
    { key: "savings", amount: sav, rule: t("split.savingsRule", { rate: pct(savings) }), locked: false },
    { key: "spend", amount: spend, rule: t("split.spendRule"), locked: false },
  ];

  return (
    <KhlassScreen title={t("split.title")} nav={false}>
      <p className="text-[15px] text-ink-soft">{t("split.lead", { amount: money(example) })}</p>
      <div className="mt-5 rounded-3xl bg-card p-5">
        <SplitBar height={18} parts={rows.map((r) => ({ key: r.key, amount: r.amount }))} />
        <ul className="mt-5 divide-y divide-line">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center gap-3 py-3" data-testid={`split-row-${r.key}`}>
              <span className={cn("h-3 w-3 shrink-0 rounded-full", POT_STYLE[r.key].dot)} />
              <span className="flex-1">
                <span className="flex items-center gap-1.5 font-medium">
                  {t(`pots.${r.key}.name`)}
                  {r.locked && <Lock size={13} className="text-ink-faint" aria-label={t("split.automatic")} />}
                </span>
                <span className="block text-[13px] text-ink-soft">{r.rule}</span>
              </span>
              <span className="tabular-nums font-medium">{money(r.amount)}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4 rounded-3xl bg-card p-5">
        <div className="flex items-baseline justify-between">
          <label className="font-semibold" htmlFor="savings">{t("split.savingsLabel")}</label>
          <span className="text-[20px] font-semibold tabular-nums text-pot-savings" data-testid="savings-pct">{pct(savings)}</span>
        </div>
        <Slider id="savings" className="mt-3" min={s.savings_min_bps} max={s.savings_max_bps} step={100}
          value={[savings]} onValueChange={(v) => setSavings(v[0])} thumbLabel={t("split.savingsLabel")} />
        <p className="mt-2 text-[13px] text-ink-soft">{t("split.savingsHint")}</p>
      </div>

      <Button size="lg" className="mt-6" onClick={save} disabled={saving} data-testid="save-split">{t("split.save")}</Button>
      {saveError && <p className="mt-2 text-sm text-warn" role="alert">{t("errors.generic")}</p>}
    </KhlassScreen>
  );
}
