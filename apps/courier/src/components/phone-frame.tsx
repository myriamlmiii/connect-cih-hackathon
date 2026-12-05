"use client";
import { useEffect, useState, type ReactNode } from "react";

const W = 390;
const H = 844;

/** A phone-sized viewport scaled to fit the projector without reflowing the UI. */
export function PhoneFrame({ children, reserveWidth = 0, fixedScale }: { children: ReactNode; reserveWidth?: number; fixedScale?: number }) {
  const [autoScale, setScale] = useState(1);
  const scale = fixedScale ?? autoScale;
  useEffect(() => {
    if (fixedScale) return;
    const fit = () => {
      const s = Math.min(1.15, (window.innerHeight - 64) / (H + 24), (window.innerWidth - reserveWidth - 32) / (W + 24));
      setScale(Math.max(0.5, s));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [reserveWidth, fixedScale]);

  return (
    <div style={{ width: (W + 24) * scale, height: (H + 24) * scale }} className="relative shrink-0">
      <div
        className="absolute left-0 top-0 origin-top-left rounded-[64px] bg-ink p-3 shadow-[0_40px_80px_-30px_rgb(29_29_27/0.55)]"
        style={{ width: W + 24, height: H + 24, transform: `scale(${scale})` }}
      >
        <div
          className="relative flex h-full w-full flex-col overflow-hidden bg-paper"
          style={{ borderRadius: "var(--radius-phone)" }}
          data-testid="phone"
        >
          <StatusBar />
          <div className="relative flex min-h-0 flex-1 flex-col">{children}</div>
        </div>
      </div>
    </div>
  );
}

function StatusBar() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex h-11 items-center justify-between px-8 text-[13px] font-semibold text-ink" dir="ltr">
      <span className="tabular-nums">20:14</span>
      <span className="absolute left-1/2 top-2 h-7 w-28 -translate-x-1/2 rounded-full bg-ink" />
      <span className="flex items-center gap-1.5" aria-hidden>
        <svg width="18" height="11" viewBox="0 0 18 11"><rect x="0" y="7" width="3" height="4" rx="1" fill="currentColor"/><rect x="5" y="5" width="3" height="6" rx="1" fill="currentColor"/><rect x="10" y="2.5" width="3" height="8.5" rx="1" fill="currentColor"/><rect x="15" y="0" width="3" height="11" rx="1" fill="currentColor"/></svg>
        <svg width="25" height="12" viewBox="0 0 25 12"><rect x="0.5" y="0.5" width="21" height="11" rx="3" stroke="currentColor" fill="none" opacity="0.4"/><rect x="2" y="2" width="16" height="8" rx="1.5" fill="currentColor"/><rect x="23" y="4" width="1.5" height="4" rx="0.75" fill="currentColor" opacity="0.4"/></svg>
      </span>
    </div>
  );
}
