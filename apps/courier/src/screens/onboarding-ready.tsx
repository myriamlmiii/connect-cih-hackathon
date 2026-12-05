"use client";
/** "Your CIH account is ready" — a real CIH account, shown with its RIB. */
import { motion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import { Link } from "@/lib/nav";

import { GlovoShell } from "@/components/glovo-shell";
import { Button } from "@/components/ui/button";
import { DEMO_COURIER, bank } from "@/config/partner";
import { api, type Profile } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useApi } from "@/lib/use-api";

function maskRib(rib: string | null) {
  if (!rib) return "";
  return `${rib.slice(0, 3)} ${rib.slice(3, 6)} •••• •••• ${rib.slice(-4)}`;
}

export default function Ready() {
  const { t } = useI18n();
  const profile = useApi<Profile>(() => api.profile(DEMO_COURIER));
  return (
    <GlovoShell nav={false}>
      <div className="flex min-h-full flex-col px-5 pb-8 pt-10">
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }}>
          <CheckCircle2 size={56} className="text-good" />
        </motion.div>
        <h1 className="mt-5 text-[28px] font-semibold leading-tight" data-testid="account-ready">{t("onboarding.ready.title")}</h1>
        <p className="mt-2 text-[15px] text-ink-soft">{t("onboarding.ready.body")}</p>

        <div className="mt-8 rounded-3xl bg-card p-5">
          <div className="flex items-center justify-between">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={bank.logo} alt="CIH Bank" className="h-5 w-auto" />
            <span className="rounded-full bg-good-wash px-2.5 py-1 text-[12px] font-medium text-good">{t("onboarding.ready.active")}</span>
          </div>
          <p className="mt-6 text-[13px] text-ink-soft">{t("onboarding.ready.accountName")}</p>
          <p className="text-[17px] font-semibold">Youssef El Amrani</p>
          <p className="mt-3 text-[13px] text-ink-soft">RIB</p>
          <p className="font-medium tabular-nums" dir="ltr" data-testid="rib">{maskRib(profile.data?.rib ?? null)}</p>
        </div>

        <div className="mt-auto pt-8">
          <Button asChild size="lg">
            <Link href="/khlass/onboarding/consent" data-testid="next">{t("common.continue")}</Link>
          </Button>
        </div>
      </div>
    </GlovoShell>
  );
}
