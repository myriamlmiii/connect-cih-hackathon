"use client";
/** Step 1 — CNIE photo (mocked capture; production uses the DGSN digital identity check). */
import { motion } from "framer-motion";
import { Camera, CheckCircle2 } from "lucide-react";
import { useRouter } from "@/lib/nav";
import { useState } from "react";

import { OnboardingShell } from "@/components/onboarding-shell";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export default function IdStep() {
  const { t } = useI18n();
  const router = useRouter();
  const [state, setState] = useState<"idle" | "scanning" | "done">("idle");

  function capture() {
    setState("scanning");
    setTimeout(() => setState("done"), 1300);
  }

  return (
    <OnboardingShell
      step="id"
      footer={state === "done" ? (
        <Button size="lg" onClick={() => router.push("/khlass/onboarding/selfie")} data-testid="next">{t("common.continue")}</Button>
      ) : (
        <Button size="lg" onClick={capture} disabled={state === "scanning"} data-testid="capture-id">
          <Camera size={18} /> {state === "scanning" ? t("onboarding.id.reading") : t("onboarding.id.cta")}
        </Button>
      )}
    >
      <h1 className="text-[24px] font-semibold leading-tight">{t("onboarding.id.title")}</h1>
      <p className="mt-2 text-[15px] text-ink-soft">{t("onboarding.id.body")}</p>

      <div className={cn("relative mt-6 aspect-[1.586] overflow-hidden rounded-3xl border-2",
        state === "done" ? "border-good bg-card" : "border-dashed border-ink/25 bg-card")}>
        {state !== "done" && (
          <div className="absolute inset-0 grid place-items-center text-ink-faint">
            <div className="text-center text-sm">{t("onboarding.id.frame")}</div>
          </div>
        )}
        {state === "scanning" && (
          <motion.div className="absolute inset-x-0 h-0.5 bg-cih shadow-[0_0_12px_2px_rgb(26_127_160/0.6)]"
            initial={{ top: "8%" }} animate={{ top: ["8%", "92%", "8%"] }} transition={{ duration: 1.3, ease: "easeInOut" }} />
        )}
        {state === "done" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 flex flex-col justify-between p-4" dir="ltr">
            <div className="flex items-start justify-between">
              <div className="text-[10px] leading-tight text-ink-soft">ROYAUME DU MAROC<br />Carte nationale d&apos;identité</div>
              <CheckCircle2 className="text-good" size={22} />
            </div>
            <div className="flex items-end gap-4">
              <div className="h-20 w-16 rounded-lg bg-line" aria-hidden />
              <div className="text-[13px] leading-snug">
                <div className="font-semibold">EL AMRANI</div>
                <div>Youssef</div>
                <div className="mt-1 tabular-nums text-ink-soft">BE845213</div>
              </div>
            </div>
          </motion.div>
        )}
      </div>
      {state === "done" && <p className="mt-4 text-[14px] font-medium text-good" role="status">{t("onboarding.id.done")}</p>}
    </OnboardingShell>
  );
}
