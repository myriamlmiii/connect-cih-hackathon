"use client";
/** Screen 6 — the quarterly declaration: Khlass prepares, the courier confirms and pays on the official portal. */
import { motion } from "framer-motion";
import { CheckCircle2, CreditCard, Landmark } from "lucide-react";
import { Link } from "@/lib/nav";
import { useState } from "react";

import { KhlassScreen } from "@/components/khlass-screen";
import { LockGate } from "@/components/lock-gate";
import { ErrorView, Loading } from "@/components/state-views";
import { Button } from "@/components/ui/button";
import { DEMO_COURIER } from "@/config/partner";
import { api, ApiError, type Declaration } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { triggerRefresh } from "@/lib/refresh";
import { useSession } from "@/lib/session";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";

export default function DeclarationPage() {
  const { t } = useI18n();
  return (
    <KhlassScreen title={t("declaration.title")} back="/khlass">
      <LockGate><DeclarationView /></LockGate>
    </KhlassScreen>
  );
}

function DeclarationView() {
  const { t, money, date, pct } = useI18n();
  const { token } = useSession();
  const res = useApi<{ declaration: Declaration | null }>(() => api.declaration(DEMO_COURIER, token!), [token]);
  const [busy, setBusy] = useState(false);
  const [portal, setPortal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (res.error) return <ErrorView error={res.error} onRetry={res.reload} />;
  if (!res.data) return <Loading />;
  const d = res.data.declaration;
  if (!d) {
    return (
      <div className="rounded-3xl bg-card p-6 text-center" data-testid="declaration-empty">
        <p className="font-semibold">{t("declaration.noneTitle")}</p>
        <p className="mt-2 text-[14px] text-ink-soft">{t("declaration.noneBody")}</p>
      </div>
    );
  }

  async function act(fn: () => Promise<Declaration>) {
    setBusy(true);
    setError(null);
    try {
      const next = await fn();
      res.setData({ declaration: next });
      triggerRefresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t("errors.generic"));
    } finally {
      setBusy(false);
    }
  }

  const steps = [
    { key: "prepared", done: true },
    { key: "confirmed", done: d.status !== "draft" },
    { key: "paid", done: d.status === "paid" },
  ];

  return (
    <div className="space-y-3" data-testid="declaration">
      <section className="rounded-3xl bg-card p-5">
        <p className="text-[13px] text-ink-soft">
          {t("declaration.period", { q: d.quarter, y: d.year, start: date(d.period_start, "day-month"), end: date(d.period_end, "long") })}
        </p>
        <p className="mt-3 text-[14px] text-ink-soft">{t("declaration.taxDue")}</p>
        <p className="text-[40px] font-semibold leading-tight tracking-tight tabular-nums" data-testid="tax-due">{money(d.tax_due)}</p>
        {d.status !== "paid" && (
          <p className={cn("mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium",
            d.already_saved ? "bg-good-wash text-good" : "bg-warn-wash text-warn")} data-testid="already-saved">
            {d.already_saved ? <CheckCircle2 size={15} /> : null}
            {d.already_saved ? t("declaration.alreadySaved") : t("declaration.notYetSaved")}
          </p>
        )}
        <dl className="mt-5 space-y-2 border-t border-line pt-4 text-[14px]">
          <Row k={t("declaration.turnover")} v={money(d.turnover)} testId="turnover" />
          {d.withheld_turnover > 0 && <Row k={t("declaration.withheld")} v={`− ${money(d.withheld_turnover)}`} />}
          <Row k={t("declaration.rate")} v={pct(d.tax_rate_bps)} />
          <Row k={t("declaration.shifts")} v={String(d.shifts)} />
          <Row k={t("declaration.deadline")} v={date(d.deadline, "long")} />
        </dl>
      </section>

      <ol className="grid grid-cols-3 gap-2 text-center text-[12px]" aria-label={t("declaration.progress")}>
        {steps.map((s, i) => (
          <li key={s.key} className={cn("rounded-2xl px-2 py-2.5", s.done ? "bg-good-wash text-good" : "bg-card text-ink-faint")}>
            <span className="block text-[15px] font-semibold">{i + 1}</span>
            {t(`declaration.steps.${s.key}`)}
          </li>
        ))}
      </ol>

      {d.status === "draft" && (
        <Button size="lg" onClick={() => act(() => api.confirmDeclaration(DEMO_COURIER, d.year, d.quarter, token!))} disabled={busy} data-testid="confirm-declaration">
          {t("declaration.confirm")}
        </Button>
      )}
      {d.status === "confirmed" && !portal && (
        <Button size="lg" onClick={() => setPortal(true)} data-testid="open-portal"><Landmark size={18} />{t("declaration.payOnPortal")}</Button>
      )}
      {d.status === "confirmed" && portal && (
        <motion.section initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="rounded-3xl border border-line bg-card p-5" data-testid="portal">
          <p className="text-[12px] text-ink-faint">{t("declaration.portalMock")}</p>
          <p className="mt-1 font-semibold">{d.portal}</p>
          <div className="mt-4 flex items-center gap-3 rounded-2xl bg-paper p-3">
            <CreditCard size={20} className="text-cih" />
            <span className="flex-1 text-[14px]">{t("declaration.card")}</span>
            <span className="font-semibold tabular-nums">{money(d.tax_due)}</span>
          </div>
          <Button size="lg" className="mt-4" onClick={() => act(() => api.payDeclaration(DEMO_COURIER, d.year, d.quarter, token!))} disabled={busy} data-testid="pay-declaration">
            {t("declaration.pay", { amount: money(d.tax_due) })}
          </Button>
        </motion.section>
      )}
      {d.status === "paid" && (
        <section className="rounded-3xl bg-good-wash p-5 text-good" role="status" data-testid="declaration-paid">
          <p className="flex items-center gap-2 font-semibold"><CheckCircle2 size={18} />{t("declaration.paidTitle")}</p>
          <p className="mt-1 text-[14px]">{t("declaration.paidBody", { date: date(d.paid_on!, "long") })}</p>
          <p className="mt-2 text-[12px]" dir="ltr">{t("payout.reference")}: {d.payment_id}</p>
          <Button asChild variant="secondary" size="sm" className="mt-3"><Link href="/khlass">{t("payout.done")}</Link></Button>
        </section>
      )}
      {error && <p className="text-sm text-warn" role="alert">{error}</p>}
      <p className="px-1 text-[12px] leading-snug text-ink-faint">{t("declaration.fine")}</p>
    </div>
  );
}

function Row({ k, v, testId }: { k: string; v: string; testId?: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-soft">{k}</dt>
      <dd className="text-end tabular-nums" data-testid={testId}>{v}</dd>
    </div>
  );
}
