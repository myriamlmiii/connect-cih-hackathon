"use client";
/** Screen 9 — the Sofac advance: pre-approved, paid straight to the garage, repaid as 8% of each payout. */
import { motion } from "framer-motion";
import { CheckCircle2, Wrench } from "lucide-react";

import { KhlassScreen } from "@/components/khlass-screen";
import { LockGate } from "@/components/lock-gate";
import { ErrorView, Loading } from "@/components/state-views";
import { Button } from "@/components/ui/button";
import { DEMO_COURIER, bank } from "@/config/partner";
import { api, type Advance } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Link } from "@/lib/nav";
import { triggerRefresh } from "@/lib/refresh";
import { useSession } from "@/lib/session";
import { useApi } from "@/lib/use-api";
import { useState } from "react";

export default function AdvanceScreen() {
  const { t } = useI18n();
  return (
    <KhlassScreen title={t("advance.title")} back="/khlass/passport">
      <LockGate><AdvanceView /></LockGate>
    </KhlassScreen>
  );
}

function AdvanceView() {
  const { t, money, pct } = useI18n();
  const { token } = useSession();
  const a = useApi<Advance>(() => api.advance(DEMO_COURIER, token!), [token]);
  const [busy, setBusy] = useState(false);
  if (a.error) return <ErrorView error={a.error} onRetry={a.reload} />;
  if (!a.data) return <Loading />;
  const d = a.data;

  async function accept() {
    setBusy(true);
    try {
      a.setData(await api.acceptAdvance(DEMO_COURIER, token!));
      triggerRefresh();
    } finally {
      setBusy(false);
    }
  }

  if (d.loan) {
    const repaidPct = Math.min(100, (d.loan.repaid_total / d.total) * 100);
    return (
      <div className="space-y-3" data-testid="advance-active">
        <motion.section initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="rounded-3xl bg-good-wash p-5 text-good">
          <p className="flex items-center gap-2 font-semibold"><CheckCircle2 size={18} />{t("advance.paidGarage", { amount: money(d.amount) })}</p>
          <p className="mt-1 text-[14px]">{t("advance.partnerGarage")} {d.garage}</p>
        </motion.section>
        <section className="rounded-3xl bg-card p-5">
          <div className="flex items-center justify-between">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={bank.sofac} alt="Sofac" className="h-4 w-auto" />
            <span className="text-[13px] text-ink-soft">{t("advance.byShare", { rate: pct(d.repayment_bps) })}</span>
          </div>
          <p className="mt-4 text-[13px] text-ink-soft">{t("advance.outstanding")}</p>
          <p className="text-[32px] font-semibold tabular-nums">{money(d.loan.outstanding)}</p>
          <div className="mt-3 h-2.5 rounded-full bg-line"><div className="h-full rounded-full bg-ink-soft" style={{ width: `${repaidPct}%` }} /></div>
          <p className="mt-2 text-[13px] text-ink-soft">{t("advance.repaidSoFar", { amount: money(d.loan.repaid_total) })}</p>
          {d.loan.last_repayments.length > 0 && (
            <p className="mt-3 text-[13px]">{t("advance.lastRepayments")}{" "}
              <span className="tabular-nums font-medium">{d.loan.last_repayments.map((r) => money(r)).join(" · ")}</span></p>
          )}
        </section>
        <Button asChild size="lg" variant="dark"><Link href="/khlass">{t("payout.done")}</Link></Button>
      </div>
    );
  }

  return (
    <div className="space-y-3" data-testid="advance-offer">
      <section className="rounded-3xl bg-card p-5">
        <div className="flex items-center justify-between">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={bank.sofac} alt="Sofac" className="h-4 w-auto" />
          <span className="rounded-full bg-good-wash px-2.5 py-1 text-[12px] font-medium text-good">{t("advance.preapproved")}</span>
        </div>
        <p className="mt-5 flex items-center gap-2 text-[14px] text-ink-soft"><Wrench size={16} />{t("advance.purpose")}</p>
        <p className="text-[40px] font-semibold leading-tight tabular-nums" data-testid="advance-amount">{money(d.amount)}</p>
        <dl className="mt-4 space-y-2 border-t border-line pt-4 text-[14px]">
          <div className="flex justify-between"><dt className="text-ink-soft">{t("advance.total")}</dt><dd className="tabular-nums font-medium">{money(d.total)}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-soft">{t("advance.repaidAs")}</dt><dd className="font-medium">{t("advance.byShare", { rate: pct(d.repayment_bps) })}</dd></div>
          <div className="flex justify-between gap-4"><dt className="whitespace-nowrap text-ink-soft">{t("advance.paidTo")}</dt><dd className="text-end font-medium">{t("advance.partnerGarage")} {d.garage}</dd></div>
        </dl>
      </section>
      <section className="rounded-3xl bg-card p-5">
        <h2 className="font-semibold">{t("advance.howTitle")}</h2>
        <ul className="mt-3 divide-y divide-line text-[14px]">
          {d.examples.map((e, i) => (
            <li key={i} className="flex items-center justify-between py-2.5">
              <span className="text-ink-soft">{t(`advance.example${i}`, { amount: money(e.payout, { decimals: false }) })}</span>
              <span className="tabular-nums font-semibold">{money(e.repayment, { decimals: false })}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[13px] leading-snug text-ink-soft">{t("advance.howBody")}</p>
      </section>
      <Button size="lg" onClick={accept} disabled={busy || !d.eligible} data-testid="accept-advance">{t("advance.accept")}</Button>
      <p className="px-1 text-[12px] leading-snug text-ink-faint">{t("advance.fine")}</p>
    </div>
  );
}
