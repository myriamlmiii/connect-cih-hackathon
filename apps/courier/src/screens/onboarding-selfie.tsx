"use client";
/** Step 2 — selfie matched against the CNIE photo (mocked). Submits the identity check. */
import { motion } from "framer-motion";
import { CheckCircle2, ScanFace } from "lucide-react";
import { useRouter } from "@/lib/nav";
import { useState } from "react";

import { OnboardingShell } from "@/components/onboarding-shell";
import { Button } from "@/components/ui/button";
import { DEMO_COURIER } from "@/config/partner";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export default function SelfieStep() {
  const { t } = useI18n();
  const router = useRouter();
  const [state, setState] = useState<"idle" | "scanning" | "done" | "error">("idle");

  async function capture() {
    setState("scanning");
    await new Promise((r) => setTimeout(r, 1200));
    try {
      await api.identity(DEMO_COURIER);
      setState("done");
    } catch {
      setState("error");
    }
  }

  return (
    <OnboardingShell
      step="selfie"
      footer={state === "done" ? (
        <Button size="lg" onClick={() => router.push("/khlass/onboarding/contract")} data-testid="next">{t("common.continue")}</Button>
      ) : (
        <Button size="lg" onClick={capture} disabled={state === "scanning"} data-testid="capture-selfie">
          {state === "scanning" ? t("onboarding.selfie.checking") : t("onboarding.selfie.cta")}
        </Button>
      )}
    >
      <h1 className="text-[24px] font-semibold leading-tight">{t("onboarding.selfie.title")}</h1>
      <p className="mt-2 text-[15px] text-ink-soft">{t("onboarding.selfie.body")}</p>
      <div className="mt-8 grid place-items-center">
        <motion.div
          className={cn("grid h-56 w-56 place-items-center rounded-full border-4 bg-card",
            state === "done" ? "border-good text-good" : state === "scanning" ? "border-cih text-cih" : "border-line text-ink-faint")}
          animate={state === "scanning" ? { scale: [1, 1.03, 1] } : { scale: 1 }}
          transition={{ duration: 1.2, repeat: state === "scanning" ? Infinity : 0 }}
        >
          {state === "done" ? <CheckCircle2 size={72} /> : <ScanFace size={72} />}
        </motion.div>
      </div>
      {state === "done" && <p className="mt-6 text-center text-[14px] font-medium text-good" role="status">{t("onboarding.selfie.done")}</p>}
      {state === "error" && <p className="mt-6 text-center text-[14px] text-warn" role="alert">{t("errors.generic")}</p>}
    </OnboardingShell>
  );
}
