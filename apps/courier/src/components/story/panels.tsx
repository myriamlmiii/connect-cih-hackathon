"use client";
/** Stage-side panels for beats 7–10: day counter + sparkline, Sofac chip, CIH console (three cards), closing card. */
import { animate, motion, useReducedMotion } from "framer-motion";
import { Check } from "lucide-react";
import { useEffect, useState } from "react";

import { bank, connect } from "@/config/partner";
import type { Locale } from "@/lib/format";
import { translate } from "@/lib/i18n";

/** "Day 1 → Day 90" with a sparkline of weekly payouts (real engine numbers). */
export function Timelapse({ lang, weekly, seconds = 4.5 }: { lang: Locale; weekly: number[]; seconds?: number }) {
  const reduce = useReducedMotion();
  const [day, setDay] = useState(1);
  useEffect(() => {
    if (reduce) { setDay(90); return; }
    const c = animate(1, 90, { duration: seconds, ease: "easeInOut", onUpdate: (v) => setDay(Math.round(v)) });
    return () => c.stop();
  }, [reduce, seconds]);

  const W = 520, H = 120, PAD = 10;
  const max = Math.max(...weekly, 1);
  const pts = weekly.map((v, i) => [PAD + (i / Math.max(weekly.length - 1, 1)) * (W - 2 * PAD), H - 8 - (v / max) * (H - 24)]);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  return (
    <div className="absolute" style={{ left: 640, top: 190, width: W }} data-testid="timelapse">
      <p className="text-center text-[72px] font-light leading-none tabular-nums text-ink-soft" data-testid="day-counter">{translate(lang, "stage.day", { n: day })}</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-10 w-full" aria-hidden>
        <motion.path d={d} fill="none" stroke="var(--color-money)" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduce ? 0 : seconds, ease: "easeInOut" }} />
      </svg>
    </div>
  );
}

export function SofacChip({ lang }: { lang: Locale }) {
  return (
    <motion.div className="absolute flex flex-col items-center" style={{ left: 590 + 341, top: 405, width: 128 }}
      initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2, duration: 0.5 }} data-testid="sofac-chip">
      <span className="h-6 w-[3px] rounded bg-line" />
      <span className="grid h-[72px] w-full place-items-center rounded-3xl border-2 border-cih bg-card shadow-md">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={bank.sofac} alt="Sofac" className="h-5 w-auto" />
      </span>
      <span className="mt-2 text-[14px] font-medium">{translate(lang, "stage.nodes.sofac")}</span>
    </motion.div>
  );
}

/** The CIH console, three cards only. The third one pulses a few times (never forever). */
export function ConsoleCards({ lang }: { lang: Locale }) {
  const reduce = useReducedMotion();
  const t = (k: string) => translate(lang, k);
  const cards = [
    { k: "paid", big: "2,000", tone: "border-line" },
    { k: "owes", big: "100%", tone: "border-line" },
    { k: "warn", big: "−40%", tone: "border-warn" },
  ] as const;
  return (
    <div className="absolute flex justify-center gap-8" style={{ left: 0, right: 0, top: 90 }} data-testid="console-cards">
      {cards.map((c, i) => (
        <motion.div key={c.k} className={`flex h-[230px] w-[340px] flex-col justify-between rounded-[32px] border-2 bg-card p-7 ${c.tone} ${c.k === "warn" ? "bg-warn-wash" : ""}`}
          initial={{ opacity: 0, y: 16 }}
          animate={c.k === "warn" && !reduce ? { opacity: 1, y: 0, boxShadow: ["0 0 0 0 rgb(163 82 0 / 0)", "0 0 0 14px rgb(163 82 0 / 0.18)", "0 0 0 0 rgb(163 82 0 / 0)"] } : { opacity: 1, y: 0 }}
          transition={c.k === "warn" ? { opacity: { delay: 0.2 + i * 0.2 }, y: { delay: 0.2 + i * 0.2 }, boxShadow: { delay: 1.4, duration: 1.4, repeat: 3 } } : { delay: 0.2 + i * 0.2, duration: 0.5 }}>
          <p className={`text-[22px] font-medium ${c.k === "warn" ? "text-warn" : "text-ink-soft"}`}>{t(`stage.console.${c.k}`)}</p>
          <p className={`text-[60px] font-semibold leading-none tabular-nums ${c.k === "warn" ? "text-warn" : ""}`}>{c.big}</p>
          <p className="text-[20px] text-ink-soft">{t(`stage.console.${c.k}Sub`)}</p>
        </motion.div>
      ))}
    </div>
  );
}

/** Final card, in CIH's use-case format: Connect × CIH Bank. */
export function ClosingCard({ lang }: { lang: Locale }) {
  const t = (k: string) => translate(lang, k);
  return (
    <motion.div className="absolute rounded-[36px] bg-card p-8 shadow-xl" style={{ left: 560, top: 70, width: 660 }}
      initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6, delay: 0.3 }} data-testid="closing-card">
      <div className="flex items-center gap-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={connect.logo} alt="Connect" className="h-16 w-auto" />
        <span className="text-[34px] font-light text-ink-faint">×</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={bank.logo} alt="CIH Bank" className="h-9 w-auto" />
      </div>
      <p className="mt-5 text-[24px] font-medium leading-snug">{t("stage.closing.sub")}</p>
      <ul className="mt-5 space-y-2 text-[20px]">
        {["c1", "c2", "c3"].map((k) => (<li key={k} className="flex items-center gap-3"><Check size={22} className="text-good" />{t(`stage.closing.${k}`)}</li>))}
      </ul>
      <div className="mt-7 grid grid-cols-3 gap-4 border-t border-line pt-6 text-center">
        {["1", "2", "3"].map((n, i) => (
          <motion.div key={n} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 + i * 0.25 }}>
            <p className="text-[40px] font-semibold leading-none text-cih-deep">{t(`stage.closing.n${n}`)}</p>
            <p className="mt-1 text-[16px] text-ink-soft">{t(`stage.closing.n${n}l`)}</p>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}
