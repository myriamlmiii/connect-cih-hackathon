"use client";
/** Step 3 — contract summary in plain language. The SMS code on the next step signs it (e-signature, law 43-20). */
import { Check, FileText } from "lucide-react";
import { useRouter } from "@/lib/nav";

import { OnboardingShell } from "@/components/onboarding-shell";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export default function ContractStep() {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <OnboardingShell
      step="contract"
      footer={<Button size="lg" onClick={() => router.push("/khlass/onboarding/otp")} data-testid="contract-accept">{t("onboarding.contract.cta")}</Button>}
    >
      <h1 className="text-[24px] font-semibold leading-tight">{t("onboarding.contract.title")}</h1>
      <p className="mt-2 text-[15px] text-ink-soft">{t("onboarding.contract.body")}</p>
      <section className="mt-6 rounded-3xl bg-card p-5">
        <ul className="space-y-3 text-[14px]">
          {["free", "fees", "limits"].map((k) => (
            <li key={k} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-good" />{t(`onboarding.contract.${k}`)}</li>
          ))}
        </ul>
        <button type="button" className="mt-4 inline-flex items-center gap-2 text-[14px] font-medium text-cih-deep underline-offset-4 hover:underline">
          <FileText size={16} />{t("onboarding.contract.read")}
        </button>
      </section>
      <p className="mt-4 text-[12px] leading-snug text-ink-faint">{t("onboarding.contract.legal")}</p>
    </OnboardingShell>
  );
}
