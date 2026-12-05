"use client";
/** Screens 4–5 — the Khlass wallet: tonight's pay, the pots, the week, the declaration and the 80k Guard. */
import { AlertCircle, BadgeCheck, ChevronRight, FileCheck2, ShieldCheck, Smartphone } from "lucide-react";
import { Link } from "@/lib/nav";
import { useRouter } from "@/lib/nav";
import { useEffect, useState } from "react";

import { KhlassScreen } from "@/components/khlass-screen";
import { LockGate } from "@/components/lock-gate";
import { Money } from "@/components/money";
import { POT_STYLE } from "@/components/pots";
import { SplitBar, type SplitPart } from "@/components/split-bar";
import { ErrorView, Loading } from "@/components/state-views";
import { Button } from "@/components/ui/button";
import { WeeklyChart } from "@/components/weekly-chart";
import { DEMO_COURIER } from "@/config/partner";
import { api, ApiError, type AvailableShift, type Profile, type Wallet } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";

export default function KhlassHome() {
  const { t } = useI18n();
  const router = useRouter();
  const profile = useApi<Profile>(() => api.profile(DEMO_COURIER));

  useEffect(() => {
    const p = profile.data;
    if (!p) return;
    const next: Record<string, string> = {
      invited: "/khlass/welcome",
      identity_checked: "/khlass/onboarding/otp",
      account_open: "/khlass/onboarding/consent",
    };
    if (p.status !== "consented") router.replace(next[p.status] ?? "/khlass/welcome");
    else if (!p.split_configured) router.replace("/khlass/split");
  }, [profile.data, router]);

  return (
    <KhlassScreen title="Connect">
      <LockGate>
        {profile.data?.status === "consented" && profile.data.split_configured ? <WalletView /> : <Loading label={t("common.loading")} />}
      </LockGate>
    </KhlassScreen>
  );
}

function WalletView() {
  const { t, pct } = useI18n();
  const { token, lock } = useSession();
  const w = useApi<Wallet>(() => api.wallet(DEMO_COURIER, token!), [token]);

  useEffect(() => {
    if (w.error?.code === "LOCKED") lock();
  }, [w.error, lock]);

  if (w.error) return <ErrorView error={w.error} onRetry={w.reload} />;
  if (!w.data) return <Loading />;
  const d = w.data;
  const potParts: SplitPart[] = [
    { key: "tax", amount: d.pots.tax },
    { key: "cnss", amount: d.pots.cnss },
    { key: "guard", amount: d.pots.guard },
    { key: "savings", amount: d.pots.savings },
    { key: "spend", amount: d.pots.spend },
  ];

  return (
    <div className="space-y-4" data-testid="wallet">
      <section aria-labelledby="bal">
        <p id="bal" className="text-[14px] text-ink-soft">{t("wallet.balance")}</p>
        <Money value={d.balance} countUp className="block text-[40px] font-semibold leading-tight tracking-tight" testId="balance" />
        <SplitBar className="mt-3" height={12} parts={potParts} />
        {d.ledger_matches_bank ? (
          <p className="mt-2 flex items-center gap-1.5 text-[12px] text-ink-faint">
            <ShieldCheck size={13} className="text-good" />{t("wallet.potsMatch")}
          </p>
        ) : (
          <p className="mt-2 flex items-center gap-1.5 text-[12px] text-warn" role="alert">
            <AlertCircle size={13} />{t("wallet.potsMismatch")}
          </p>
        )}
      </section>

      {d.available.slice().reverse().map((s) => <ShiftCard key={s.shift_id} shift={s} />)}

      {d.owed.map((o) => (
        <div key={o.shift_id} className="flex gap-3 rounded-3xl bg-warn-wash p-4 text-[14px] text-warn" role="status" data-testid="owed">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{t("wallet.owed", { amount: "" })}<b className="tabular-nums"><MoneyText v={o.owed_to_platform} /></b>{t("wallet.owedEnd")}</p>
        </div>
      ))}

      {d.declaration_ready && (
        <Link href="/khlass/declaration" className="flex items-center gap-4 rounded-3xl bg-ink p-5 text-white" data-testid="declaration-ready">
          <FileCheck2 size={26} className="shrink-0 text-glovo" />
          <span className="flex-1">
            <span className="block font-semibold">{t("wallet.declarationReady", { q: d.declaration_ready.quarter, y: d.declaration_ready.year })}</span>
            <span className="block text-[13px] text-white/70">{d.declaration_ready.already_saved ? t("wallet.declarationReadyBody") : t("wallet.declarationReadyNotSaved")}</span>
          </span>
          <ChevronRight className="rtl:rotate-180" />
        </Link>
      )}

      <section aria-labelledby="pots-title">
        <h2 id="pots-title" className="mb-2 mt-2 text-[17px] font-semibold">{t("wallet.pots")}</h2>
        <div className="grid grid-cols-2 gap-3">
          <PotCard k="tax" amount={d.pots.tax + d.pots.guard} note={d.pots.guard > 0 ? t("wallet.taxWithReserve", { amount: "" }) : t("pots.tax.note")} reserve={d.pots.guard} />
          <PotCard k="cnss" amount={d.pots.cnss} note={t("pots.cnss.note")} />
          <PotCard k="savings" amount={d.pots.savings} note={t("pots.savings.note", { rate: pct(d.savings_bps) })} />
          <PotCard k="spend" amount={d.pots.spend} note={t("pots.spend.note")} />
        </div>
      </section>

      <section className="rounded-3xl bg-card p-5" aria-labelledby="week-title">
        <h2 id="week-title" className="font-semibold">{t("wallet.weekly")}</h2>
        <div className="mt-4"><WeeklyChart weeks={d.weekly} /></div>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-soft">
          {(["tax", "cnss", "guard", "savings", "spend"] as const)
            .filter((k) => k !== "guard" || d.weekly.some((wk) => wk.guard > 0))
            .map((k) => (
              <li key={k} className="flex items-center gap-1.5">
                <span className={cn("h-2 w-2 rounded-full", POT_STYLE[k].dot, POT_STYLE[k].hatch && "hatch")} />{t(`pots.${k}.name`)}
              </li>
            ))}
        </ul>
      </section>

      {d.passport_ready && (
        <Link href={d.loan ? "/khlass/advance" : "/khlass/passport"} className="flex items-center gap-4 rounded-3xl bg-card p-5" data-testid="passport-entry">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-cih-wash text-cih"><BadgeCheck size={22} /></span>
          <span className="flex-1">
            <span className="block font-semibold">{d.loan ? t("wallet.loanTitle") : t("wallet.passportTitle")}</span>
            <span className="block text-[13px] text-ink-soft">
              {d.loan ? t("wallet.loanBody", { amount: "" }) : t("wallet.passportBody")}
              {d.loan ? <b className="tabular-nums"><MoneyText v={d.loan.outstanding} /></b> : null}
            </span>
          </span>
          <ChevronRight className="text-ink-faint rtl:rotate-180" />
        </Link>
      )}

      <GuardTeaser wallet={d} />

      <Link href="/cih" className="flex items-center justify-center gap-2 rounded-3xl border border-line px-4 py-3 text-[14px] font-medium text-ink-soft hover:bg-card" data-testid="open-cih">
        <Smartphone size={16} />{t("wallet.openCih")}
      </Link>

      {d.recent_payouts.length > 0 && (
        <section aria-labelledby="recent-title">
          <h2 id="recent-title" className="mb-2 text-[17px] font-semibold">{t("wallet.recent")}</h2>
          <ul className="divide-y divide-line rounded-3xl bg-card px-5">
            {d.recent_payouts.map((p) => (
              <li key={p.payout_id}>
                <Link href={`/khlass/payout?id=${p.payout_id}`} className="block py-3.5">
                  <span className="flex items-baseline justify-between">
                    <span className="text-[14px]"><DateText iso={p.paid_on} /></span>
                    <span className="font-semibold"><MoneyText v={p.amount} /></span>
                  </span>
                  <SplitBar className="mt-2" height={6} parts={Object.entries(p.split).map(([key, amount]) => ({ key: key as SplitPart["key"], amount }))} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function MoneyText({ v }: { v: number }) {
  const { money } = useI18n();
  return <>{money(v)}</>;
}
function DateText({ iso }: { iso: string }) {
  const { date } = useI18n();
  return <>{date(iso, "weekday")}</>;
}

function ShiftCard({ shift }: { shift: AvailableShift }) {
  const { t, money, date } = useI18n();
  const { token } = useSession();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function claim() {
    setBusy(true);
    setError(null);
    try {
      const p = await api.claim(DEMO_COURIER, shift.shift_id, token!);
      router.push(`/khlass/payout?id=${p.payout_id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t("errors.generic"));
      setBusy(false);
    }
  }

  const hasCash = shift.customer_cash_held > 0;
  return (
    <section className="rounded-3xl border-2 border-cih bg-card p-5" data-testid="shift-card" aria-labelledby={`sh-${shift.shift_id}`}>
      <p id={`sh-${shift.shift_id}`} className="text-[13px] font-medium text-cih">{t("wallet.tonight", { date: date(shift.work_date, "weekday") })}</p>
      <dl className="mt-3 space-y-1.5 text-[15px]">
        <div className="flex justify-between"><dt className="text-ink-soft">{t("wallet.earned")}</dt><dd className="tabular-nums">{money(shift.earnings)}</dd></div>
        <div className="flex justify-between"><dt className="text-ink-soft">{t("wallet.cashHeld")}</dt><dd className="whitespace-nowrap tabular-nums">{hasCash ? `− ${money(shift.customer_cash_held)}` : money(0)}</dd></div>
        {shift.withholding > 0 && (
          <div className="flex justify-between"><dt className="text-ink-soft">{t("wallet.withheld")}</dt><dd className="tabular-nums">− {money(shift.withholding)}</dd></div>
        )}
      </dl>
      <div className="mt-3 border-t border-line pt-3">
        <span className="block text-[14px] font-medium">{t("wallet.availableNow")}</span>
        <span className="block whitespace-nowrap text-[34px] font-semibold leading-tight tabular-nums" data-testid="advance">{money(shift.advance)}</span>
      </div>
      {hasCash && <p className="mt-2 text-[13px] leading-snug text-ink-soft" data-testid="cash-explainer">{t("wallet.cashExplainer", { cash: money(shift.customer_cash_held) })}</p>}
      <Button size="lg" className="mt-4" onClick={claim} disabled={busy} data-testid="get-paid">
        {busy ? t("wallet.paying") : t("wallet.getPaid")}
      </Button>
      <p className="mt-2 text-center text-[12px] text-ink-faint">{t("wallet.free")}</p>
      {error && <p className="mt-2 text-sm text-warn" role="alert">{error}</p>}
    </section>
  );
}

function PotCard({ k, amount, note, reserve }: { k: "tax" | "cnss" | "savings" | "spend"; amount: number; note: string; reserve?: number }) {
  const { t, money } = useI18n();
  return (
    <div className="rounded-3xl bg-card p-4" data-testid={`pot-${k}`}>
      <p className="flex items-center gap-2 text-[13px] text-ink-soft">
        <span className={cn("h-2.5 w-2.5 rounded-full", POT_STYLE[k].dot)} />
        {t(`pots.${k}.name`)}
      </p>
      <Money value={amount} countUp className="mt-1 block whitespace-nowrap text-[17px] font-semibold" />
      <p className="mt-1 text-[12px] leading-snug text-ink-faint">
        {note}
        {reserve ? <span className="tabular-nums"> {money(reserve)}</span> : null}
      </p>
    </div>
  );
}

function GuardTeaser({ wallet }: { wallet: Wallet }) {
  const { t, money, date } = useI18n();
  const g = wallet.guard;
  const text =
    g.status === "will_cross" && g.crossing_date ? t("guard.teaserWillCross", { date: date(g.crossing_date, "long") })
    : g.status === "learning" ? t("guard.teaserLearning")
    : g.status === "crossed" ? t("guard.teaserCrossed")
    : t("guard.teaserSafe");
  return (
    <Link href="/khlass/guard" className="block rounded-3xl bg-card p-5" data-testid="guard-teaser">
      <span className="flex items-center justify-between">
        <span className="font-semibold">{t("guard.title")}</span>
        <ChevronRight size={18} className="text-ink-faint rtl:rotate-180" />
      </span>
      <span className="mt-3 block h-2 overflow-hidden rounded-full bg-line">
        <span className="block h-full rounded-full bg-pot-tax" style={{ width: `${g.progress_bps / 100}%` }} />
      </span>
      <span className="mt-2 flex justify-between text-[12px] text-ink-soft">
        <span className="tabular-nums">{money(g.ytd_turnover, { decimals: false })}</span>
        <span className="tabular-nums">{money(g.threshold, { decimals: false })}</span>
      </span>
      <span className="mt-2 block text-[14px] leading-snug text-ink-soft">{text}</span>
    </Link>
  );
}
