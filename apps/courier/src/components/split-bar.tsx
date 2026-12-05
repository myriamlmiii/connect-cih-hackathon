"use client";
/**
 * The split bar: Khlass's signature element. One payout, one bar, divided into the pots it was sorted into.
 * 2px surface gaps between segments, rounded outer ends, the 80k reserve drawn with a hatch (never colour alone).
 */
import { motion, useReducedMotion } from "framer-motion";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { POT_ORDER, POT_STYLE, type SplitKey } from "./pots";

export type SplitPart = { key: SplitKey; amount: number };

export function SplitBar({
  parts,
  height = 14,
  animate = false,
  delay = 0,
  className,
  label,
}: {
  parts: SplitPart[];
  height?: number;
  animate?: boolean;
  delay?: number;
  className?: string;
  label?: string;
}) {
  const reduce = useReducedMotion();
  const { t, money } = useI18n();
  const shown = POT_ORDER.map((k) => parts.find((p) => p.key === k)).filter((p): p is SplitPart => !!p && p.amount > 0);
  const total = shown.reduce((s, p) => s + p.amount, 0);
  const aria = label ?? shown.map((p) => `${t(`pots.${p.key}.name`)} ${money(p.amount)}`).join(", ");

  if (total === 0) {
    return <div className={cn("w-full rounded-full bg-line", className)} style={{ height }} role="img" aria-label={aria} />;
  }
  return (
    <div className={cn("flex w-full gap-[2px]", className)} style={{ height }} role="img" aria-label={aria}>
      {shown.map((p, i) => {
        const style = POT_STYLE[p.key];
        const pct = (p.amount / total) * 100;
        return (
          <motion.div
            key={p.key}
            className={cn(
              style.bg,
              style.hatch && "hatch",
              "min-w-[3px] first:rounded-s-full last:rounded-e-full",
            )}
            initial={animate && !reduce ? { flexBasis: "0%", opacity: 0 } : false}
            animate={{ flexBasis: `${pct}%`, opacity: 1 }}
            transition={{ duration: 0.55, delay: animate ? delay + i * 0.18 : 0, ease: [0.22, 1, 0.36, 1] }}
            style={{ flexGrow: 0, flexShrink: 1 }}
            title={`${t(`pots.${p.key}.name`)} · ${money(p.amount)}`}
          />
        );
      })}
    </div>
  );
}

export function SplitLegend({ parts, className }: { parts: SplitPart[]; className?: string }) {
  const { t, money } = useI18n();
  const shown = POT_ORDER.map((k) => parts.find((p) => p.key === k)).filter((p): p is SplitPart => !!p && p.amount > 0);
  return (
    <ul className={cn("space-y-2 text-[14px]", className)}>
      {shown.map((p) => (
        <li key={p.key} className="flex items-center gap-2">
          <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", POT_STYLE[p.key].dot, POT_STYLE[p.key].hatch && "hatch")} />
          <span className="text-ink-soft">{t(`pots.${p.key}.name`)}</span>
          <span className="ms-auto tabular-nums text-ink">{money(p.amount)}</span>
        </li>
      ))}
    </ul>
  );
}
