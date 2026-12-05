"use client";
/** Screen 1 — Glovo courier home. Glovo shows its own data; it only knows whether Khlass is enrolled. */
import { CheckCircle2, ChevronRight } from "lucide-react";
import { Link } from "@/lib/nav";

import { GlovoShell } from "@/components/glovo-shell";
import { Money } from "@/components/money";
import { SplitBar } from "@/components/split-bar";
import { ErrorView, Loading } from "@/components/state-views";
import { Button } from "@/components/ui/button";
import { connect, partner } from "@/config/partner";
import { api, type GlovoToday, type KhlassStatus } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useApi } from "@/lib/use-api";

export default function GlovoHome() {
  const { t, date } = useI18n();
  const today = useApi<GlovoToday>(() => api.glovoToday(partner.courierId));
  const status = useApi<KhlassStatus>(() => api.khlassStatus(partner.courierId));

  if (today.error) return <GlovoShell><ErrorView error={today.error} onRetry={today.reload} /></GlovoShell>;
  if (!today.data || !status.data) return <GlovoShell><Loading /></GlovoShell>;
  const d = today.data;
  const enrolled = status.data.enrolled;

  return (
    <GlovoShell tab="home">
      <div className="space-y-4 px-4 pb-8 pt-5">
        <div>
          <p className="text-[15px] text-ink-soft">{date(d.date, "weekday")}</p>
          <h1 className="text-[26px] font-semibold leading-tight">{t("glovo.greeting", { name: "Youssef" })}</h1>
        </div>

        <section className="rounded-3xl bg-card p-5" aria-labelledby="today-title">
          <div className="flex items-center justify-between">
            <h2 id="today-title" className="text-[15px] font-medium text-ink-soft">
              {d.shift_done ? t("glovo.shiftDone") : t("glovo.noShift")}
            </h2>
            {d.shift_done && <CheckCircle2 size={18} className="text-glovo-green" aria-hidden />}
          </div>
          <Money value={d.earnings} className="mt-1 block text-[34px] font-semibold leading-none" testId="glovo-earnings" />
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-paper p-3">
              <dt className="text-ink-soft">{t("glovo.orders")}</dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums">{d.orders}</dd>
            </div>
            <div className="rounded-2xl bg-paper p-3">
              <dt className="text-ink-soft">{t("glovo.cashHeld")}</dt>
              <dd className="mt-0.5 text-lg font-semibold"><Money value={d.customer_cash_held} /></dd>
            </div>
          </dl>
        </section>

        {!enrolled ? (
          <section className="overflow-hidden rounded-3xl bg-ink p-5 text-white" data-testid="khlass-banner">
            <div className="flex items-center gap-2 text-[13px] text-white/70">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={connect.mark} alt="" className="h-4 w-auto" />
              {t("banner.eyebrow")}
            </div>
            <h2 className="mt-3 text-[24px] font-semibold leading-[1.15]">{t("banner.title")}</h2>
            <p className="mt-2 text-[15px] leading-snug text-white/75">
              {t("banner.body", { amount: "" })}
              <Money value={d.earnings} className="font-semibold text-white" />
              {t("banner.bodyEnd")}
            </p>
            <SplitBar
              className="mt-5"
              height={10}
              animate
              delay={0.3}
              parts={[
                { key: "tax", amount: 1 },
                { key: "cnss", amount: 2 },
                { key: "savings", amount: 9 },
                { key: "spend", amount: 88 },
              ]}
              label={t("banner.barLabel")}
            />
            <Button asChild variant="primary" size="lg" className="mt-5">
              <Link href="/khlass/welcome" data-testid="banner-cta">{t("banner.cta")}</Link>
            </Button>
          </section>
        ) : (
          <Link href="/khlass" className="flex items-center gap-4 rounded-3xl bg-card p-5" data-testid="khlass-enrolled">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={connect.mark} alt="" className="h-9 w-auto" />
            <span className="flex-1">
              <span className="block font-semibold">{t("banner.enrolledTitle")}</span>
              <span className="block text-sm text-ink-soft">
                {status.data.last_payout_sent_on
                  ? t("banner.lastPayout", { date: date(status.data.last_payout_sent_on, "short") })
                  : t("banner.enrolledBody")}
              </span>
            </span>
            <ChevronRight className="text-ink-faint rtl:rotate-180" />
          </Link>
        )}

        <section className="flex items-center justify-between rounded-3xl bg-card p-5">
          <span className="text-[15px] text-ink-soft">{t("glovo.week")}</span>
          <Money value={d.week_earnings} className="text-lg font-semibold" />
        </section>
      </div>
    </GlovoShell>
  );
}
