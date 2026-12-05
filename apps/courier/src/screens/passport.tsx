"use client";
/** Screen 8 — the income passport: an explainable score built from verified payouts, owned by the courier. */
import { BadgeCheck, ChevronRight } from "lucide-react";

import { KhlassScreen } from "@/components/khlass-screen";
import { LockGate } from "@/components/lock-gate";
import { Reasons } from "@/components/reasons";
import { ErrorView, Loading } from "@/components/state-views";
import { Button } from "@/components/ui/button";
import { DEMO_COURIER } from "@/config/partner";
import { api, type Passport } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Link } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { useApi } from "@/lib/use-api";

export default function PassportScreen() {
  const { t } = useI18n();
  return (
    <KhlassScreen title={t("passport.title")} back="/khlass">
      <LockGate><PassportView /></LockGate>
    </KhlassScreen>
  );
}

function PassportView() {
  const { t, money } = useI18n();
  const { token } = useSession();
  const p = useApi<Passport>(() => api.passport(DEMO_COURIER, token!), [token]);
  if (p.error) return <ErrorView error={p.error} onRetry={p.reload} />;
  if (!p.data) return <Loading />;
  const d = p.data;
  const pos = ((d.score - 300) / 600) * 100;
  const total = d.sources.platform + d.sources.qr_tips + d.sources.logged_cash || 1;
  const sources = [
    { key: "platform", amount: d.sources.platform, badge: t("passport.verified") },
    { key: "qr", amount: d.sources.qr_tips, badge: t("passport.verified") },
    { key: "cash", amount: d.sources.logged_cash, badge: t("passport.weighted") },
  ];

  return (
    <div className="space-y-3" data-testid="passport">
      <section className="rounded-3xl bg-ink p-5 text-white">
        <p className="text-[13px] text-white/70">{t("passport.scoreLabel")}</p>
        <div className="mt-1 flex items-end gap-3">
          <span className="text-[56px] font-semibold leading-none tabular-nums" data-testid="score">{d.score}</span>
          <span className="mb-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[13px] font-medium">{t("passport.band", { band: d.band })}</span>
        </div>
        <div className="relative mt-5 h-2 rounded-full bg-gradient-to-r from-white/15 via-white/30 to-cih-blue" aria-hidden>
          <span className="absolute -top-1.5 h-5 w-1.5 -translate-x-1/2 rounded-full bg-white" style={{ insetInlineStart: `${pos}%` }} />
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] text-white/50" dir="ltr"><span>300</span><span>900</span></div>
        <p className="mt-3 text-[13px] text-white/70">
          {t("passport.basis", { weeks: d.weeks_observed })}
        </p>
      </section>

      <section className="rounded-3xl bg-card p-5" aria-labelledby="why">
        <h2 id="why" className="font-semibold">{t("passport.why")}</h2>
        <div className="mt-4"><Reasons items={d.contributions} /></div>
      </section>

      <section className="rounded-3xl bg-card p-5" aria-labelledby="src">
        <h2 id="src" className="font-semibold">{t("passport.sources")}</h2>
        <ul className="mt-3 space-y-3 text-[14px]">
          {sources.map((s) => (
            <li key={s.key}>
              <div className="flex items-baseline justify-between gap-3">
                <span>{t(`passport.src.${s.key}`)}</span>
                <span className="whitespace-nowrap tabular-nums font-medium">{money(s.amount, { decimals: false })}</span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 flex-1 rounded-full bg-line">
                  <div className={s.key === "cash" ? "hatch h-full rounded-full bg-ink-soft" : "h-full rounded-full bg-pot-savings"}
                    style={{ width: `${Math.max((s.amount / total) * 100, 2)}%` }} />
                </div>
                <span className="flex items-center gap-1 text-[12px] text-ink-soft">
                  {s.key !== "cash" && <BadgeCheck size={13} className="text-good" />}{s.badge}
                </span>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[12px] leading-snug text-ink-faint">{t("passport.owned")}</p>
      </section>

      {d.eligible ? (
        <Button asChild size="lg"><Link href="/khlass/advance" data-testid="see-offer">{t("passport.seeOffer")}<ChevronRight size={18} className="rtl:rotate-180" /></Link></Button>
      ) : (
        <p className="rounded-3xl bg-card p-5 text-[14px] text-ink-soft">{t("passport.notYet", { weeks: Math.max(d.min_weeks - d.weeks_observed, 1) })}</p>
      )}
      <p className="px-1 text-[12px] leading-snug text-ink-faint">{t("passport.fine")}</p>
    </div>
  );
}
