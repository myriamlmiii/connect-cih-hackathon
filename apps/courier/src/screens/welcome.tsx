"use client";
/** Khlass introduction: what changes tonight, who is behind it. */
import { CalendarCheck2, Layers3, Zap } from "lucide-react";
import { Link } from "@/lib/nav";
import { useRouter } from "@/lib/nav";
import { useEffect } from "react";

import { GlovoShell } from "@/components/glovo-shell";
import { Button } from "@/components/ui/button";
import { DEMO_COURIER, bank, connect } from "@/config/partner";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

export default function Welcome() {
  const { t } = useI18n();
  const router = useRouter();

  useEffect(() => {
    api.profile(DEMO_COURIER).then((p) => {
      if (p.status === "consented") router.replace("/khlass");
    }).catch(() => {});
  }, [router]);

  const points = [
    { icon: <Zap size={20} />, title: t("welcome.p1Title"), body: t("welcome.p1Body") },
    { icon: <Layers3 size={20} />, title: t("welcome.p2Title"), body: t("welcome.p2Body") },
    { icon: <CalendarCheck2 size={20} />, title: t("welcome.p3Title"), body: t("welcome.p3Body") },
  ];
  return (
    <GlovoShell nav={false}>
      <div className="flex min-h-full flex-col px-5 pb-8 pt-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={connect.mark} alt="Connect" className="h-12 w-auto self-start" />
        <h1 className="mt-6 text-[32px] font-semibold leading-[1.08] tracking-tight">{t("welcome.title")}</h1>
        <p className="mt-3 text-[16px] leading-snug text-ink-soft">{t("welcome.lead")}</p>
        <ul className="mt-7 space-y-5">
          {points.map((p) => (
            <li key={p.title} className="flex gap-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-cih-wash text-cih">{p.icon}</span>
              <span>
                <span className="block font-semibold">{p.title}</span>
                <span className="block text-[14px] leading-snug text-ink-soft">{p.body}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-auto pt-8">
          <div className="mb-5 flex items-center gap-4 text-[12px] text-ink-faint">
            <span>{t("welcome.group")}</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={bank.logo} alt="CIH Bank" className="h-4 w-auto" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={bank.lanaCash} alt="Lana Cash" className="h-9 w-auto" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={bank.sofac} alt="Sofac" className="h-3.5 w-auto" />
          </div>
          <Button asChild size="lg">
            <Link href="/khlass/onboarding/id" data-testid="welcome-cta">{t("welcome.cta")}</Link>
          </Button>
          <p className="mt-3 text-center text-[13px] text-ink-soft">{t("welcome.fine")}</p>
        </div>
      </div>
    </GlovoShell>
  );
}
