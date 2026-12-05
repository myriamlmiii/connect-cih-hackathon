"use client";
/** Step 4 — phone OTP: the code signs the contract. Verifying it opens the CIH customer + account (POST /customers, POST /accounts). */
import { useRouter } from "@/lib/nav";
import { useEffect, useRef, useState } from "react";

import { OnboardingShell } from "@/components/onboarding-shell";
import { Button } from "@/components/ui/button";
import { DEMO_COURIER } from "@/config/partner";
import { api, ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const DEMO_CODE = "482913";

export default function OtpStep() {
  const { t } = useI18n();
  const router = useRouter();
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [state, setState] = useState<"idle" | "verifying" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => refs.current[0]?.focus(), []);

  async function verify(code: string) {
    setState("verifying");
    try {
      await api.otp(DEMO_COURIER, code);
      router.push("/khlass/onboarding/consent");
    } catch (e) {
      setState("error");
      setError(e instanceof ApiError ? e.message : t("errors.generic"));
    }
  }

  function set(i: number, v: string) {
    const d = v.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[i] = d;
    setDigits(next);
    if (d && i < 5) refs.current[i + 1]?.focus();
    if (next.every(Boolean)) void verify(next.join(""));
  }

  async function autofill() {
    const next = Array(6).fill("");
    for (let i = 0; i < 6; i++) {
      next[i] = DEMO_CODE[i];
      setDigits([...next]);
      await new Promise((r) => setTimeout(r, 90));
    }
    void verify(DEMO_CODE);
  }

  return (
    <OnboardingShell
      step="otp"
      footer={<Button size="lg" variant="secondary" onClick={autofill} disabled={state === "verifying"} data-testid="otp-autofill">{t("onboarding.otp.autofill")}</Button>}
    >
      <h1 className="text-[24px] font-semibold leading-tight">{t("onboarding.otp.title")}</h1>
      <p className="mt-2 text-[15px] text-ink-soft">{t("onboarding.otp.body", { phone: "+212 6•• •• 45 21" })}</p>
      <p className="mt-1 text-[15px] font-medium text-cih-deep">{t("onboarding.otp.sign")}</p>
      <div className="mt-8 flex justify-between gap-2" dir="ltr">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => { refs.current[i] = el; }}
            value={d}
            onChange={(e) => set(i, e.target.value)}
            onKeyDown={(e) => { if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus(); }}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            aria-label={t("onboarding.otp.digit", { n: i + 1 })}
            className={cn("h-14 w-12 rounded-2xl border-2 bg-card text-center text-2xl font-semibold tabular-nums outline-none focus:border-cih",
              state === "error" ? "border-warn" : "border-line")}
          />
        ))}
      </div>
      <p className="mt-4 h-5 text-sm" role="status">
        {state === "verifying" ? <span className="text-ink-soft">{t("onboarding.otp.opening")}</span>
          : state === "error" ? <span className="text-warn">{error}</span> : null}
      </p>
    </OnboardingShell>
  );
}
