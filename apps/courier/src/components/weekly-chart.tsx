"use client";
/** Weekly money received, stacked by pot. Thin bars, 2px gaps, rounded tops, legend + hover tooltip, table fallback. */
import { useState } from "react";

import type { Week } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { POT_STYLE, type SplitKey } from "./pots";

const KEYS: SplitKey[] = ["tax", "cnss", "guard", "savings", "spend"];
const FILL: Record<string, string> = {
  tax: "var(--color-pot-tax)",
  cnss: "var(--color-pot-cnss)",
  guard: "var(--color-pot-tax)",
  savings: "var(--color-pot-savings)",
  spend: "var(--color-pot-spend)",
};

export function WeeklyChart({ weeks }: { weeks: Week[] }) {
  const { t, money, date } = useI18n();
  const [hover, setHover] = useState<number | null>(null);
  const W = 326;
  const H = 150;
  const top = 18;
  const bottom = 22;
  const max = Math.max(1, ...weeks.map((w) => w.total));
  const slot = W / weeks.length;
  const barW = Math.min(22, slot * 0.5);
  const scale = (v: number) => (v / max) * (H - top - bottom);
  const best = weeks.reduce((bi, w, i, arr) => (w.total > arr[bi].total ? i : bi), 0);

  return (
    <figure className="relative" dir="ltr">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={t("wallet.chartLabel")}>
        <defs>
          <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="var(--color-pot-tax)" />
            <rect width="2" height="6" fill="rgb(255 255 255 / 0.55)" />
          </pattern>
        </defs>
        <line x1="0" x2={W} y1={H - bottom} y2={H - bottom} stroke="var(--color-line)" />
        {weeks.map((w, i) => {
          const x = i * slot + (slot - barW) / 2;
          let y = H - bottom;
          const segs = KEYS.filter((k) => (w[k as keyof Week] as number) > 0);
          return (
            <g key={w.week_start} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)}
              onBlur={() => setHover(null)} tabIndex={0} aria-label={`${date(w.week_start, "short")}: ${money(w.total)}`}>
              <rect x={i * slot} y={0} width={slot} height={H} fill="transparent" />
              {segs.map((k, si) => {
                const h = Math.max(scale(w[k as keyof Week] as number) - (si < segs.length - 1 ? 2 : 0), 1);
                y -= scale(w[k as keyof Week] as number);
                const isTop = si === segs.length - 1;
                return (
                  <path key={k} d={roundedTop(x, y, barW, h, isTop ? 4 : 0)} fill={k === "guard" ? "url(#hatch)" : FILL[k]}
                    opacity={hover === null || hover === i ? 1 : 0.45} />
                );
              })}
              <text x={i * slot + slot / 2} y={H - 6} textAnchor="middle" fontSize="10" fill="var(--color-ink-faint)">
                {date(w.week_start, "short")}
              </text>
              {i === best && w.total > 0 && hover === null && (
                <text x={i * slot + slot / 2} y={H - bottom - scale(w.total) - 5} textAnchor="middle" fontSize="10" fill="var(--color-ink-soft)">
                  {money(w.total, { decimals: false })}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hover !== null && weeks[hover].total > 0 && (
        <div className="pointer-events-none absolute -top-2 left-1/2 z-10 w-52 -translate-x-1/2 -translate-y-full rounded-2xl bg-ink p-3 text-[12px] text-white shadow-lg">
          <p className="font-semibold">{t("wallet.weekOf", { date: date(weeks[hover].week_start, "day-month") })}</p>
          <ul className="mt-1.5 space-y-1">
            {KEYS.filter((k) => (weeks[hover][k as keyof Week] as number) > 0).map((k) => (
              <li key={k} className="flex items-center gap-2">
                <span className={cn("h-2 w-2 rounded-full", POT_STYLE[k].dot, POT_STYLE[k].hatch && "hatch")} />
                <span className="text-white/75">{t(`pots.${k}.name`)}</span>
                <span className="ms-auto tabular-nums">{money(weeks[hover][k as keyof Week] as number)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <table className="sr-only">
        <caption>{t("wallet.chartLabel")}</caption>
        <tbody>
          {weeks.map((w) => (
            <tr key={w.week_start}><th>{w.week_start}</th><td>{money(w.total)}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, h, w / 2);
  if (rr <= 0) return `M${x},${y}h${w}v${h}h${-w}z`;
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}z`;
}
