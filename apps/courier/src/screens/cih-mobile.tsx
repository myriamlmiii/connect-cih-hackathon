"use client";
/** Screen 11 — the same account seen from a CIH banking app (concept view, not the real CIH Mobile design). */
import { ArrowDownLeft, ArrowUpRight, ChevronLeft } from "lucide-react";

import { LockGate } from "@/components/lock-gate";
import { ErrorView, Loading } from "@/components/state-views";
import { DEMO_COURIER, bank } from "@/config/partner";
import { api, type CihMobile } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Link } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";

export default function CihMobileScreen() {
  const { t, dir } = useI18n();
  return (
    <div dir={dir} className="flex h-full min-h-0 flex-col bg-card">
      <header className="flex items-center gap-2 border-b border-line px-4 pb-3 pt-12">
        <Link href="/khlass" aria-label={t("common.back")} className="grid h-9 w-9 place-items-center rounded-full hover:bg-paper">
          <ChevronLeft size={22} className="rtl:rotate-180" />
        </Link>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={bank.logo} alt="CIH Bank" className="h-5 w-auto" />
        <span className="ms-auto rounded-full bg-paper px-2.5 py-1 text-[11px] text-ink-soft">{t("cih.concept")}</span>
      </header>
      <main className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4">
        <LockGate><View /></LockGate>
      </main>
    </div>
  );
}

/** Bank labels come from the engine/backend in a fixed form; show them in the current language. */
function txLabel(label: string, t: (k: string, v?: Record<string, string | number>) => string): string {
  if (label.startsWith("Sofac")) return t("cih.tx.sofac");
  const m = /T(\d) (\d{4})$/.exec(label);
  if (label.startsWith("Portail") && m) return t("cih.tx.portal", { q: m[1], y: m[2] });
  return label;
}

function txChannel(channel: string, t: (k: string) => string): string {
  const key = { "Virement instantané": "instant", "Prélèvement": "debit", "Carte CIH": "card" }[channel];
  return key ? t(`cih.tx.${key}`) : channel;
}

function View() {
  const { t, money, date } = useI18n();
  const { token } = useSession();
  const d = useApi<CihMobile>(() => api.cihMobile(DEMO_COURIER, token!), [token]);
  if (d.error) return <ErrorView error={d.error} onRetry={d.reload} />;
  if (!d.data) return <Loading />;
  return (
    <div className="space-y-4" data-testid="cih-mobile">
      <p className="text-[20px] font-semibold">{t("cih.hello")}</p>
      <section className="rounded-3xl bg-gradient-to-br from-cih to-cih-deep p-5 text-white">
        <p className="text-[13px] text-white/80">{t("cih.account")}</p>
        <p className="mt-1 text-[34px] font-semibold tabular-nums" data-testid="cih-balance">{money(d.data.balance)}</p>
        <p className="mt-3 text-[12px] tabular-nums text-white/80" dir="ltr">RIB {d.data.rib.slice(0, 3)} {d.data.rib.slice(3, 6)} •••• {d.data.rib.slice(-4)}</p>
      </section>
      <p className="rounded-2xl bg-paper p-3 text-[13px] text-ink-soft">{t("cih.same")}</p>
      <section>
        <h2 className="mb-2 font-semibold">{t("cih.transactions")}</h2>
        <ul className="divide-y divide-line">
          {d.data.transactions.map((tx, i) => (
            <li key={i} className="flex items-center gap-3 py-3">
              <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full", tx.amount > 0 ? "bg-good-wash text-good" : "bg-paper text-ink-soft")}>
                {tx.amount > 0 ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{txLabel(tx.label, t)}</span>
                <span className="block text-[12px] text-ink-faint">{date(tx.date, "short")} · {txChannel(tx.channel, t)}</span>
              </span>
              <span className={cn("whitespace-nowrap tabular-nums text-[14px] font-semibold", tx.amount > 0 && "text-good")}>
                {tx.amount > 0 ? "+" : "−"} {money(Math.abs(tx.amount))}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
