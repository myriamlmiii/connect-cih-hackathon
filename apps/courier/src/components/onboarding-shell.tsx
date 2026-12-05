"use client";
/** Full-screen onboarding inside the Glovo app: 5 real steps, so the progress is numbered. */
import { X } from "lucide-react";
import { Link } from "@/lib/nav";
import type { ReactNode } from "react";

import { connect } from "@/config/partner";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { GlovoShell } from "./glovo-shell";

const STEPS = ["id", "selfie", "contract", "otp", "consent"] as const;

export function OnboardingShell({ step, children, footer }: { step: (typeof STEPS)[number]; children: ReactNode; footer?: ReactNode }) {
  const { t } = useI18n();
  const idx = STEPS.indexOf(step);
  return (
    <GlovoShell nav={false}>
      <div className="flex min-h-full flex-col px-5 pb-8 pt-4">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[13px] text-ink-soft">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={connect.logo} alt={connect.name} className="h-7 w-auto" />
          </span>
          <Link href="/" aria-label={t("common.close")} className="grid h-9 w-9 place-items-center rounded-full hover:bg-line">
            <X size={20} />
          </Link>
        </div>
        <ol className="mt-4 grid grid-cols-5 gap-1.5" aria-label={t("onboarding.progress", { step: idx + 1, total: STEPS.length })}>
          {STEPS.map((s, i) => (
            <li key={s} className={cn("h-1.5 rounded-full", i <= idx ? "bg-cih" : "bg-line")}>
              <span className="sr-only">{t(`onboarding.steps.${s}`)}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-[13px] text-ink-soft">
          {t("onboarding.stepOf", { step: idx + 1, total: STEPS.length })} · {t(`onboarding.steps.${step}`)}
        </p>
        <div className="mt-4 flex-1">{children}</div>
        {footer && <div className="mt-6 space-y-3">{footer}</div>}
      </div>
    </GlovoShell>
  );
}
