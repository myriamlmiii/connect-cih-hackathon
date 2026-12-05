"use client";
/** The Connect prepaid card (phase 1: wallet + prepaid card by Lana Cash, white label). */
import { bank, connect } from "@/config/partner";
import { cn } from "@/lib/utils";

export function ConnectCard({ rib, className }: { rib?: string; className?: string }) {
  return (
    <div className={cn("relative aspect-[1.586/1] w-full overflow-hidden rounded-3xl bg-gradient-to-br from-cih-deep to-cih p-5 text-white shadow-lg", className)} data-testid="connect-card">
      <div className="flex items-start justify-between">
        <span className="rounded-xl bg-paper px-2.5 py-1.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={connect.logo} alt="Connect" className="h-8 w-auto" />
        </span>
        <span className="text-[11px] uppercase tracking-widest text-white/70">Prepaid</span>
      </div>
      <p className="absolute bottom-12 start-5 font-medium tabular-nums tracking-wider" dir="ltr" data-testid="rib">{rib ?? "•••• •••• •••• 4521"}</p>
      <div className="absolute bottom-4 end-5 start-5 flex items-center justify-between text-[11px] text-white/80" dir="ltr">
        <span>YOUSSEF EL AMRANI</span>
        <span className="flex items-center gap-1.5 rounded-lg bg-paper px-1.5 py-0.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={bank.lanaCash} alt="Lana Cash" className="h-5 w-auto" />
        </span>
      </div>
    </div>
  );
}
