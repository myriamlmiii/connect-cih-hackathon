"use client";
/** Screen 4 (after the tap) — the payout receipt: money lands, then sorts itself into the pots. */
import { motion, useReducedMotion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import { Link } from "@/lib/nav";
import { usePathInfo } from "@/lib/nav";

import { KhlassScreen } from "@/components/khlass-screen";
import { LockGate } from "@/components/lock-gate";
import { Money } from "@/components/money";
import { SplitBar, SplitLegend, type SplitPart } from "@/components/split-bar";
import { ErrorView, Loading } from "@/components/state-views";
import { Button } from "@/components/ui/button";
import { DEMO_COURIER } from "@/config/partner";
import { api, type Payout } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { useApi } from "@/lib/use-api";

export default function PayoutPage() {
  const { t } = useI18n();
  return (
    <KhlassScreen title={t("payout.title")} back="/khlass">
      <LockGate><Receipt /></LockGate>
    </KhlassScreen>
  );
}

function Receipt() {
  const { t, money, date } = useI18n();
  const reduce = useReducedMotion();
  const id = usePathInfo().query.get("id") ?? "0";
  const { token } = useSession();
  const p = useApi<Payout>(() => api.payout(DEMO_COURIER, Number(id), token!), [id, token]);
  if (p.error) return <ErrorView error={p.error} onRetry={p.reload} />;
  if (!p.data) return <Loading />;
  const d = p.data;
  const parts: SplitPart[] = Object.entries(d.split).map(([key, amount]) => ({ key: key as SplitPart["key"], amount }));

  return (
    <div data-testid="receipt">
      <motion.div initial={reduce ? false : { y: -16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.45 }}
        className="flex flex-col items-center pt-4 text-center">
        <CheckCircle2 size={44} className="text-good" />
        <p className="mt-3 text-[15px] text-ink-soft">{t("payout.sent", { date: date(d.paid_on, "weekday") })}</p>
        <Money value={d.amount} className="mt-1 text-[44px] font-semibold leading-none tracking-tight" testId="receipt-amount" />
        <p className="mt-2 text-[13px] text-ink-faint">{t("payout.instant")}</p>
      </motion.div>

      <section className="mt-7 rounded-3xl bg-card p-5" aria-labelledby="sorted">
        <h2 id="sorted" className="font-semibold">{t("payout.sorted")}</h2>
        <SplitBar className="mt-4" height={22} animate delay={0.5} parts={parts} />
        <SplitLegend className="mt-4" parts={parts} />
      </section>

      <section className="mt-3 rounded-3xl bg-card p-5 text-[14px]">
        <dl className="space-y-2">
          <div className="flex justify-between"><dt className="text-ink-soft">{t("payout.confirmed")}</dt><dd className="tabular-nums">{money(d.earnings)}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-soft">{t("payout.cash")}</dt><dd className="tabular-nums">− {money(d.customer_cash_held)}</dd></div>
          {d.withholding > 0 && <div className="flex justify-between"><dt className="text-ink-soft">{t("wallet.withheld")}</dt><dd className="tabular-nums">− {money(d.withholding)}</dd></div>}
          <div className="flex justify-between border-t border-line pt-2 font-semibold"><dt>{t("payout.advanced")}</dt><dd className="tabular-nums">{money(d.amount)}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-soft">{t("payout.fee")}</dt><dd className="font-medium text-good">{money(0)}</dd></div>
        </dl>
        <p className="mt-3 text-[12px] text-ink-faint" dir="ltr">{t("payout.reference")}: {d.transfer_id}</p>
      </section>

      <Button asChild size="lg" variant="dark" className="mt-5"><Link href="/khlass" data-testid="back-to-wallet">{t("payout.done")}</Link></Button>
    </div>
  );
}
