"use client";
/** Step 5 — explicit consent (law 09-08, CNDP) before Glovo shares any earnings with CIH. */
import { Check, EyeOff, Send } from "lucide-react";
import { Link } from "@/lib/nav";
import { useRouter } from "@/lib/nav";
import { useState } from "react";

import { OnboardingShell } from "@/components/onboarding-shell";
import { Button } from "@/components/ui/button";
import { DEMO_COURIER } from "@/config/partner";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

export default function Consent() {
  const { t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function accept() {
    setBusy(true);
    try {
      await api.consent(DEMO_COURIER);
      router.push("/khlass/onboarding/ready");
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  return (
    <OnboardingShell
      step="consent"
      footer={<>
        <Button size="lg" onClick={accept} disabled={busy} data-testid="consent-accept">{t("onboarding.consent.accept")}</Button>
        <Button asChild size="lg" variant="ghost"><Link href="/">{t("onboarding.consent.later")}</Link></Button>
      </>}
    >
      <h1 className="text-[24px] font-semibold leading-tight">{t("onboarding.consent.title")}</h1>
      <p className="mt-2 text-[15px] text-ink-soft">{t("onboarding.consent.body")}</p>

      <section className="mt-6 rounded-3xl bg-card p-5">
        <h2 className="flex items-center gap-2 font-semibold"><Send size={17} className="text-cih" />{t("onboarding.consent.sentTitle")}</h2>
        <ul className="mt-3 space-y-2 text-[14px]">
          {["sent1", "sent2", "sent3"].map((k) => (
            <li key={k} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-good" />{t(`onboarding.consent.${k}`)}</li>
          ))}
        </ul>
      </section>
      <section className="mt-3 rounded-3xl bg-card p-5">
        <h2 className="flex items-center gap-2 font-semibold"><EyeOff size={17} className="text-ink-soft" />{t("onboarding.consent.seenTitle")}</h2>
        <p className="mt-2 text-[14px] text-ink-soft">{t("onboarding.consent.seenBody")}</p>
      </section>
      <p className="mt-4 text-[12px] leading-snug text-ink-faint">{t("onboarding.consent.legal")}</p>
      {error && <p className="mt-2 text-sm text-warn" role="alert">{t("errors.generic")}</p>}
    </OnboardingShell>
  );
}
