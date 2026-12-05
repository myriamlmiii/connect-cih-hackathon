"use client";
/** The partner app chrome (Glovo courier app). Khlass lives inside it as a tab. */
import { Home, Package, UserRound } from "lucide-react";
import { Link } from "@/lib/nav";
import { useState, type ReactNode } from "react";

import { connect, partner } from "@/config/partner";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function GlovoLogo({ className }: { className?: string }) {
  const [idx, setIdx] = useState(0);
  const src = partner.logoCandidates[idx];
  if (!src) {
    return <span className={cn("text-[22px] font-bold tracking-tight text-ink", className)}>{partner.name}</span>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={partner.name} className={cn("h-7 w-auto", className)} onError={() => setIdx((i) => i + 1)} />;
}

export function GlovoShell({ children, nav = true, tab = "home" }: { children: ReactNode; nav?: boolean; tab?: "home" | "khlass" }) {
  const { t, dir } = useI18n();
  return (
    <div dir={dir} className="flex h-full min-h-0 flex-col">
      <header className="bg-glovo px-5 pb-3 pt-12">
        <div className="flex items-center justify-between">
          <GlovoLogo />
          <span className="inline-flex items-center gap-2 rounded-full bg-ink/90 px-3 py-1 text-[13px] font-medium text-white">
            <span className="h-2 w-2 rounded-full bg-glovo-green" />
            {t("glovo.online")}
          </span>
        </div>
      </header>
      <p className="bg-[#fff0c7] px-4 py-1 text-center text-[11px] text-ink/75" dir="ltr" data-testid="disclaimer">
        {partner.disclaimer}
      </p>
      <main className="no-scrollbar relative min-h-0 flex-1 overflow-y-auto">{children}</main>
      {nav && (
        <nav className="grid grid-cols-4 border-t border-line bg-card px-2 pb-6 pt-2 text-[11px]" aria-label={t("glovo.nav")}>
          <NavItem href="/" active={tab === "home"} label={t("glovo.tabs.home")} icon={<Home size={22} />} />
          <NavItem label={t("glovo.tabs.orders")} icon={<Package size={22} />} />
          <NavItem
            href="/khlass"
            active={tab === "khlass"}
            label="Connect"
            testId="tab-khlass"
            // eslint-disable-next-line @next/next/no-img-element
            icon={<img src={connect.mark} alt="" className="h-[22px] w-auto" />}
          />
          <NavItem label={t("glovo.tabs.profile")} icon={<UserRound size={22} />} />
        </nav>
      )}
    </div>
  );
}

function NavItem({ href, active, label, icon, testId }: { href?: string; active?: boolean; label: string; icon: ReactNode; testId?: string }) {
  const body = (
    <span className={cn("flex flex-col items-center gap-1 rounded-xl py-1", active ? "text-ink" : "text-ink-faint")}>
      {icon}
      <span className={cn(active && "font-semibold")}>{label}</span>
    </span>
  );
  if (!href) return <span aria-disabled="true">{body}</span>;
  return (
    <Link href={href} aria-current={active ? "page" : undefined} data-testid={testId}>
      {body}
    </Link>
  );
}
