"use client";
/** "powered by CIH Bank & Lana Cash" with both logos. Shown on every Connect screen. */
import { bank } from "@/config/partner";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function PoweredBy({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { t } = useI18n();
  return (
    <span className={cn("flex items-center gap-1.5 text-[11px] text-ink-faint", className)}>
      {t("common.poweredByLead")}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={bank.logo} alt="CIH Bank" className={compact ? "h-3 w-auto" : "h-3.5 w-auto"} />
      <span aria-hidden>&amp;</span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={bank.lanaCash} alt="Lana Cash" className={compact ? "h-6 w-auto" : "h-7 w-auto"} />
    </span>
  );
}
