"use client";
/** Displays an amount; optionally counts up from its previous value (the moment money lands). */
import { useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function Money({
  value,
  countUp = false,
  className,
  decimals = true,
  testId,
}: {
  value: number;
  countUp?: boolean;
  className?: string;
  decimals?: boolean;
  testId?: string;
}) {
  const { money } = useI18n();
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const prev = useRef(value);

  useEffect(() => {
    const from = prev.current;
    prev.current = value;
    if (!countUp || reduce || from === value) {
      setShown(value);
      return;
    }
    const start = performance.now();
    const dur = 900;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(from + (value - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, countUp, reduce]);

  return (
    <span className={cn("tabular-nums", className)} data-testid={testId} data-value={value}>
      {money(shown, { decimals })}
    </span>
  );
}
