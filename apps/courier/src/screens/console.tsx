"use client";
/** Screen 10 — CIH risk console (desktop). Portfolio is synthetic; Youssef's row is live from the demo. */
import { AlertTriangle, ArrowLeft, PauseCircle } from "lucide-react";

import { Reasons } from "@/components/reasons";
import { bank, partner } from "@/config/partner";
import { api, type ConsoleData } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Link } from "@/lib/nav";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";

// Synthetic pilot portfolio (fictional couriers), labelled as such on screen.
const PORTFOLIO = [
  { name: "Amine R.", months: 9, weekly: 182_000, score: 812, advance: 300_000, state: "ok" },
  { name: "Hamza T.", months: 7, weekly: 165_500, score: 776, advance: 250_000, state: "ok" },
  { name: "Salma E.", months: 5, weekly: 149_000, score: 731, advance: 0, state: "eligible" },
  { name: "Karim B.", months: 6, weekly: 88_500, score: 641, advance: 200_000, state: "warning" },
  { name: "Omar L.", months: 4, weekly: 171_000, score: 702, advance: 150_000, state: "ok" },
  { name: "Yassine M.", months: 2, weekly: 120_000, score: 0, advance: 0, state: "learning" },
  { name: "Imane K.", months: 8, weekly: 158_000, score: 789, advance: 300_000, state: "ok" },
];
const KARIM_WEEKS = [176, 181, 169, 174, 178, 172, 166, 171, 104, 97, 92];

export default function ConsoleScreen() {
  const { t, money, date, dir } = useI18n();
  const c = useApi<ConsoleData>(() => api.console());
  const y = c.data?.youssef;
  const rows = [
    ...(y ? [{ name: "Youssef E.", months: y.months_active, weekly: y.avg_weekly, score: y.score,
      advance: y.loan_outstanding, state: y.early_warning ? "warning" : y.loan_outstanding ? "ok" : y.score >= 650 ? "eligible" : "learning", live: true }] : []),
    ...PORTFOLIO.map((p) => ({ ...p, live: false })),
  ];
  const max = Math.max(...KARIM_WEEKS);

  return (
    <div dir={dir} className="mx-auto w-full max-w-[1180px] text-ink" data-testid="console">
      <header className="flex flex-wrap items-center gap-4 rounded-3xl bg-card px-6 py-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={bank.logo} alt="CIH Bank" className="h-6 w-auto" />
        <span className="h-6 w-px bg-line" />
        <h1 className="text-[18px] font-semibold">{t("console.title")}</h1>
        <span className="rounded-full bg-paper px-3 py-1 text-[12px] text-ink-soft">{t("console.pilot", { platform: partner.name })}</span>
        <span className="ms-auto text-[13px] text-ink-soft">{c.data ? date(c.data.today, "long") : ""}</span>
        <Link href="/khlass" className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-[13px] hover:bg-paper">
          <ArrowLeft size={15} className="rtl:rotate-180" />{t("console.backToPhone")}
        </Link>
      </header>

      <section className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          [t("console.kpi.couriers"), "2 000"],
          [t("console.kpi.advances"), "600"],
          [t("console.kpi.book"), money(180_000_000, { decimals: false })],
          [t("console.kpi.alerts"), "1"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-3xl bg-card p-5">
            <p className="text-[13px] text-ink-soft">{k}</p>
            <p className="mt-1 whitespace-nowrap text-[24px] font-semibold tabular-nums">{v}</p>
          </div>
        ))}
      </section>
      <p className="mt-2 px-2 text-[12px] text-ink-faint">{t("console.kpiNote")}</p>

      <div className="mt-4 grid gap-4">
        <section className="rounded-3xl bg-card p-5">
          <h2 className="font-semibold">{t("console.portfolio")}</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-[14px] [&_td]:px-2 [&_th]:px-2">
              <thead className="text-start text-[12px] text-ink-soft">
                <tr className="border-b border-line">
                  <th className="py-2 text-start font-normal">{t("console.col.courier")}</th>
                  <th className="py-2 text-end font-normal">{t("console.col.months")}</th>
                  <th className="py-2 text-end font-normal">{t("console.col.weekly")}</th>
                  <th className="py-2 text-end font-normal">{t("console.col.score")}</th>
                  <th className="py-2 text-end font-normal">{t("console.col.advance")}</th>
                  <th className="py-2 ps-4 text-start font-normal">{t("console.col.status")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.name} className={cn("border-b border-line last:border-0", r.live && "bg-cih-wash")} data-testid={r.live ? "console-youssef" : undefined}>
                    <td className="py-2.5 font-medium">{r.name}{r.live && <span className="ms-2 text-[11px] font-normal text-cih">{t("console.live")}</span>}</td>
                    <td className="py-2.5 text-end tabular-nums">{r.months}</td>
                    <td className="whitespace-nowrap py-2.5 text-end tabular-nums">{money(r.weekly, { decimals: false })}</td>
                    <td className="py-2.5 text-end tabular-nums font-semibold">{r.score || "—"}</td>
                    <td className="whitespace-nowrap py-2.5 text-end tabular-nums">{r.advance ? money(r.advance, { decimals: false }) : "—"}</td>
                    <td className="py-2.5 ps-4"><Status s={r.state} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[12px] text-ink-faint">{t("console.synthetic")}</p>
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-3xl bg-ink p-5 text-white">
            <p className="text-[13px] text-white/70">{t("console.scoreOf", { name: "Youssef E." })}</p>
            {y ? (
              <>
                <p className="mt-1 text-[40px] font-semibold leading-none tabular-nums">{y.score}</p>
                <div className="mt-4"><Reasons items={y.contributions} max={4} dark /></div>
                <p className="mt-4 text-[12px] text-white/60">{t("console.decision")}</p>
              </>
            ) : (
              <p className="mt-2 text-[14px] text-white/70">{t("console.noYoussef")}</p>
            )}
          </section>

          <section className="rounded-3xl border-2 border-warn bg-card p-5" data-testid="early-warning">
            <p className="flex items-center gap-2 font-semibold text-warn"><AlertTriangle size={18} />{t("console.ewTitle")}</p>
            <p className="mt-2 text-[14px]">{t("console.ewBody", { name: "Karim B." })}</p>
            <div className="mt-4 flex h-16 items-end gap-1" aria-label={t("console.ewChart")} role="img" dir="ltr">
              {KARIM_WEEKS.map((v, i) => (
                <div key={i} className={cn("flex-1 rounded-t", i >= 8 ? "bg-warn" : "bg-line")} style={{ height: `${(v / max) * 100}%` }} />
              ))}
            </div>
            <p className="mt-3 flex items-center gap-2 rounded-2xl bg-warn-wash p-3 text-[13px] text-warn">
              <PauseCircle size={16} />{t("console.ewAction")}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function Status({ s }: { s: string }) {
  const { t } = useI18n();
  const cls: Record<string, string> = {
    ok: "bg-good-wash text-good", eligible: "bg-cih-wash text-cih-deep", warning: "bg-warn-wash text-warn", learning: "bg-paper text-ink-soft",
  };
  return <span className={cn("inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-medium", cls[s])}>{t(`console.state.${s}`)}</span>;
}
