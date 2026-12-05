"use client";
import { useI18n } from "@/lib/i18n";
import type { Locale } from "@/lib/format";
import { cn } from "@/lib/utils";

const LANGS: { id: Locale; label: string }[] = [
  { id: "ary", label: "الدارجة" },
  { id: "ar", label: "عربية" },
  { id: "en", label: "EN" },
];

export function LangSwitch({ className }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <div role="group" aria-label={t("common.language")} className={cn("inline-flex rounded-full bg-card p-1 text-sm", className)}>
      {LANGS.map((l) => (
        <button
          key={l.id}
          type="button"
          onClick={() => setLocale(l.id)}
          aria-pressed={locale === l.id}
          className={cn("rounded-full px-3 py-1.5 transition-colors", locale === l.id ? "bg-ink text-white" : "text-ink-soft hover:text-ink")}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
