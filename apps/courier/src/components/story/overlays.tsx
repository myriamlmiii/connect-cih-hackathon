"use client";
/** Full-phone overlays used by Story Mode: cold-open black screen, lock screen + notification, the four jars. */
import { animate, motion, useReducedMotion } from "framer-motion";
import { CalendarCheck, PiggyBank, Repeat } from "lucide-react";
import { useEffect, useState } from "react";

import { Money } from "@/components/money";
import { connect } from "@/config/partner";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type JarSplit = { tax: number; cnss: number; savings: number; spend: number };
export type Overlay =
  | { kind: "black" }
  | { kind: "lock"; notif: boolean; amount: number }
  | { kind: "jars"; total: number; split: JarSplit }
  | { kind: "credit"; score: number; offer: { amount: number; rateBps: number } | null }
  | null;

export function PhoneOverlay({ overlay, onNotif }: { overlay: Overlay; onNotif?: () => void }) {
  if (!overlay) return null;
  return (
    <div className="absolute inset-0 z-40" data-testid="phone-overlay" data-kind={overlay.kind}>
      {overlay.kind === "black" && <Black />}
      {overlay.kind === "lock" && <Lock notif={overlay.notif} amount={overlay.amount} onNotif={onNotif} />}
      {overlay.kind === "jars" && <Jars total={overlay.total} split={overlay.split} />}
      {overlay.kind === "credit" && <Credit score={overlay.score} offer={overlay.offer} />}
    </div>
  );
}

function Black() {
  return (
    <div className="grid h-full w-full place-items-center bg-black">
      <motion.span
        className="text-[84px] font-semibold text-white"
        dir="rtl"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.9, duration: 0.6, ease: "easeOut" }}
      >
        خلاص؟
      </motion.span>
    </div>
  );
}

function Lock({ notif, amount, onNotif }: { notif: boolean; amount: number; onNotif?: () => void }) {
  const { t, money } = useI18n();
  return (
    <div className="flex h-full w-full flex-col items-center bg-gradient-to-b from-[#0e3f50] to-[#0b2530] px-5 pt-24 text-white">
      <p className="text-[15px] text-white/70">{t("phoneStory.lockDate")}</p>
      <p className="mt-1 text-[88px] font-light leading-none tabular-nums" dir="ltr">18:42</p>
      <div className="mt-16 w-full">
        {notif && (
          <motion.div
            role={onNotif ? "button" : undefined}
            tabIndex={onNotif ? 0 : undefined}
            onClick={onNotif}
            onKeyDown={(e) => { if (onNotif && (e.key === "Enter" || e.key === " ")) onNotif(); }}
            className={cn("flex items-center gap-3 rounded-3xl bg-white/90 p-4 text-ink shadow-xl backdrop-blur", onNotif && "cursor-pointer")}
            initial={{ y: -30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            data-testid="notification"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-paper">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={connect.mark} alt="" className="h-7 w-auto" />
            </span>
            <span className="min-w-0">
              <span className="block text-[12px] font-medium text-ink-soft">{t("phoneStory.notifApp")}</span>
              <span className="block text-[17px] font-semibold leading-tight">{t("phoneStory.notifBody", { amount: money(amount, { decimals: false }) })}</span>
            </span>
          </motion.div>
        )}
      </div>
    </div>
  );
}

const JARS: { key: keyof JarSplit; bg: string }[] = [
  { key: "tax", bg: "bg-pot-tax" },
  { key: "cnss", bg: "bg-pot-cnss" },
  { key: "savings", bg: "bg-pot-savings" },
  { key: "spend", bg: "bg-pot-spend" },
];

function Jars({ total, split }: { total: number; split: JarSplit }) {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  return (
    <div className="flex h-full w-full flex-col items-center bg-paper px-5 pt-24">
      <h2 className="text-center text-[20px] font-semibold">{t("phoneStory.jarsTitle")}</h2>
      <Money value={total} className="mt-3 text-[44px] font-semibold leading-none text-money-deep" />
      <motion.div className="mt-2 h-10 w-1 rounded bg-money" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} style={{ originY: 0 }} transition={{ duration: reduce ? 0 : 0.5 }} />
      <div className="mt-2 grid w-full grid-cols-4 gap-3" data-testid="jars">
        {JARS.map((j, i) => {
          const share = total ? split[j.key] / total : 0;
          const level = Math.min(0.95, 0.12 + 0.88 * Math.sqrt(share)); // stylised: tiny pots stay visible; amounts are exact
          return (
            <div key={j.key} className="flex flex-col items-center">
              <div className="relative h-36 w-full overflow-hidden rounded-b-3xl rounded-t-lg border-2 border-ink/25 bg-card">
                <motion.div
                  className={cn("absolute inset-x-0 bottom-0", j.bg)}
                  initial={{ height: "0%" }}
                  animate={{ height: `${level * 100}%` }}
                  transition={{ delay: reduce ? 0 : 0.5 + i * 0.35, duration: reduce ? 0 : 0.9, ease: "easeOut" }}
                />
              </div>
              <span className="mt-2 text-center text-[12px] font-medium leading-tight">{t(`pots.${j.key}.name`)}</span>
              <Money value={split[j.key]} className="text-[13px] text-ink-soft" />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Credit({ score, offer }: { score: number; offer: { amount: number; rateBps: number } | null }) {
  const { t, money, pct } = useI18n();
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? score : 300);
  useEffect(() => {
    if (reduce) return;
    const c = animate(300, score, { duration: 2, delay: 0.3, ease: "easeOut", onUpdate: (v) => setShown(Math.round(v)) });
    return () => c.stop();
  }, [score, reduce]);
  const R = 70, C = 2 * Math.PI * R, frac = (score - 300) / 600;
  const chips = [{ icon: Repeat, k: "r1" }, { icon: CalendarCheck, k: "r2" }, { icon: PiggyBank, k: "r3" }];
  return (
    <div className="flex h-full w-full flex-col items-center bg-paper px-5 pt-20">
      <p className="text-[15px] text-ink-soft">{t("phoneStory.scoreLabel")}</p>
      <div className="relative mt-3 grid h-[180px] w-[180px] place-items-center" data-testid="score-ring">
        <svg viewBox="0 0 180 180" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="90" cy="90" r={R} fill="none" stroke="var(--color-line)" strokeWidth="14" />
          <motion.circle cx="90" cy="90" r={R} fill="none" stroke="var(--color-cih)" strokeWidth="14" strokeLinecap="round"
            strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - frac) }} transition={{ duration: reduce ? 0 : 2, delay: 0.3, ease: "easeOut" }} />
        </svg>
        <span className="text-[56px] font-semibold leading-none tabular-nums" data-testid="score-value">{shown}</span>
      </div>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {chips.map(({ icon: Icon, k }, i) => (
          <motion.span key={k} className="flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-[13px] font-medium shadow-sm"
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 1.4 + i * 0.25 }}>
            <Icon size={15} className="text-cih" />{t(`phoneStory.${k}`)}
          </motion.span>
        ))}
      </div>
      {offer && (
        <motion.div className="mt-6 w-full rounded-3xl bg-ink p-5 text-center text-white" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} data-testid="credit-offer">
          <p className="text-[12px] text-white/60">{t("phoneStory.offerTitle")}</p>
          <p className="mt-1 text-[38px] font-semibold leading-none tabular-nums text-money">{money(offer.amount, { decimals: false })}</p>
          <p className="mt-2 text-[14px]">{t("phoneStory.offerPaid")} · {t("phoneStory.offerShare", { rate: pct(offer.rateBps) })}</p>
        </motion.div>
      )}
    </div>
  );
}
