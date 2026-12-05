"use client";
/** Screen 7 — the 80k Guard: projects the crossing date and provisions for it. Provision and comply. */
import { CalendarClock, Info } from "lucide-react";

import { KhlassScreen } from "@/components/khlass-screen";
import { LockGate } from "@/components/lock-gate";
import { ErrorView, Loading } from "@/components/state-views";
import { DEMO_COURIER } from "@/config/partner";
import { api, type Guard } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { useApi } from "@/lib/use-api";

export default function GuardPage() {
  const { t } = useI18n();
  return (
    <KhlassScreen title={t("guard.title")} back="/khlass">
      <LockGate><GuardView /></LockGate>
    </KhlassScreen>
  );
}

function GuardView() {
  const { t, money, date, pct } = useI18n();
  const { token } = useSession();
  const g = useApi<Guard>(() => api.guard(DEMO_COURIER, token!), [token]);
  if (g.error) return <ErrorView error={g.error} onRetry={g.reload} />;
  if (!g.data) return <Loading />;
  const d = g.data;
  const projected = d.projected_annual ?? d.ytd_turnover;
  const scaleMax = Math.max(d.threshold, projected) * 1.05;
  const pctOf = (v: number) => `${Math.min(100, (v / scaleMax) * 100)}%`;
  const reservePct = d.reserve_target ? Math.min(100, (d.reserved / d.reserve_target) * 100) : 0;

  return (
    <div className="space-y-3" data-testid="guard">
      <section className="rounded-3xl bg-card p-5">
        <p className="text-[13px] text-ink-soft">{t("guard.withClient", { client: d.client, year: d.year })}</p>
        <p className="mt-1 text-[32px] font-semibold leading-tight tabular-nums">{money(d.ytd_turnover)}</p>

        <div className="relative mt-6 h-12" dir="ltr" aria-hidden>
          <div className="absolute inset-x-0 top-4 h-3 rounded-full bg-line" />
          {d.projected_annual && (
            <div className="absolute top-4 h-3 rounded-full bg-pot-tax/25" style={{ width: pctOf(projected) }} />
          )}
          <div className="absolute top-4 h-3 rounded-full bg-pot-tax" style={{ width: pctOf(d.ytd_turnover) }} />
          <div className="absolute top-1 h-9 w-0.5 bg-ink" style={{ left: pctOf(d.threshold) }} />
          <span className="absolute top-0 -translate-x-full whitespace-nowrap pe-2 text-[11px] font-medium" style={{ left: pctOf(d.threshold) }}>
            {money(d.threshold, { decimals: false })}
          </span>
        </div>
        <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-soft">
          <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-pot-tax" />{t("guard.legendSoFar")}</li>
          {d.projected_annual && <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-pot-tax/25" />{t("guard.legendProjected", { amount: money(projected, { decimals: false }) })}</li>}
        </ul>
      </section>

      {d.status === "will_cross" && d.crossing_date && (
        <section className="rounded-3xl bg-ink p-5 text-white" data-testid="guard-crossing">
          <p className="flex items-center gap-2 text-[13px] text-white/70"><CalendarClock size={16} />{t("guard.projectedCrossing")}</p>
          <p className="mt-1 text-[26px] font-semibold" data-testid="crossing-date">{date(d.crossing_date, "long")}</p>
          <p className="mt-3 text-[14px] leading-snug text-white/80">
            {t("guard.explain", { client: d.client, rate: pct(d.withholding_rate_bps), base: pct(d.tax_rate_bps) })}
          </p>
        </section>
      )}

      {d.status === "will_cross" && (
        <section className="rounded-3xl bg-card p-5" data-testid="guard-reserve">
          <p className="font-semibold">{t("guard.reserveTitle")}</p>
          <p className="mt-1 text-[14px] text-ink-soft">{t("guard.reserveBody", { amount: money(d.reserve_target), date: d.crossing_date ? date(d.crossing_date, "day-month") : "" })}</p>
          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-line">
            <div className="hatch h-full rounded-full bg-pot-tax" style={{ width: `${reservePct}%` }} />
          </div>
          <p className="mt-2 flex justify-between text-[13px]">
            <span>{t("guard.reserved", { amount: money(d.reserved) })}</span>
            <span className="text-ink-soft">{money(d.reserve_target)}</span>
          </p>
        </section>
      )}

      {d.status === "learning" && (
        <section className="rounded-3xl bg-card p-5" data-testid="guard-learning">
          <p className="font-semibold">{t("guard.learningTitle")}</p>
          <p className="mt-1 text-[14px] text-ink-soft">{t("guard.learningBody", { days: d.min_days - d.days_observed })}</p>
        </section>
      )}
      {d.status === "safe" && (
        <section className="rounded-3xl bg-good-wash p-5 text-good"><p className="font-semibold">{t("guard.safeTitle")}</p></section>
      )}
      {d.status === "crossed" && (
        <section className="rounded-3xl bg-card p-5"><p className="font-semibold">{t("guard.crossedTitle")}</p>
          <p className="mt-1 text-[14px] text-ink-soft">{t("guard.crossedBody", { client: d.client, rate: pct(d.withholding_rate_bps) })}</p></section>
      )}

      <p className="flex gap-2 px-1 text-[12px] leading-snug text-ink-faint"><Info size={14} className="mt-0.5 shrink-0" />{t("guard.fine")}</p>
    </div>
  );
}
