"use client";
/** Explainable score: each factor's contribution in points, with a plain-language sentence. */
import type { Contribution } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function useReasonText() {
  const { t, money } = useI18n();
  return (c: Contribution) => {
    const v = c.key === "level" || c.key === "savings" || c.key === "cash" ? money(Number(c.value), { decimals: false }) : c.value;
    return t(`passport.reasons.${c.key}`, { value: v });
  };
}

export function Reasons({ items, max = 5, dark = false }: { items: Contribution[]; max?: number; dark?: boolean }) {
  const text = useReasonText();
  const top = items.slice(0, max);
  const scale = Math.max(...top.map((c) => Math.abs(c.points)), 1);
  return (
    <ul className="space-y-3">
      {top.map((c) => (
        <li key={c.key}>
          <div className="flex items-baseline justify-between gap-3 text-[14px]">
            <span className={dark ? "text-white/90" : "text-ink"}>{text(c)}</span>
            <span className={cn("shrink-0 tabular-nums text-[13px] font-semibold", c.points < 0 ? "text-warn" : dark ? "text-white" : "text-good")}>
              {c.points > 0 ? "+" : ""}{c.points}
            </span>
          </div>
          <div className={cn("mt-1.5 h-1.5 rounded-full", dark ? "bg-white/10" : "bg-line")}>
            <div className={cn("h-full rounded-full", c.points < 0 ? "bg-warn" : dark ? "bg-cih-blue" : "bg-good")}
              style={{ width: `${(Math.abs(c.points) / scale) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
