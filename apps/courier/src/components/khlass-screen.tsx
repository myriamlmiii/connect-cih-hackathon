"use client";
/** A Khlass screen inside the Glovo shell: back button, title, and the bank behind it. */
import { ChevronLeft } from "lucide-react";
import { useRouter } from "@/lib/nav";
import type { ReactNode } from "react";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { GlovoShell } from "./glovo-shell";
import { PoweredBy } from "./powered-by";

export function KhlassScreen({
  title,
  back,
  children,
  nav = true,
  className,
}: {
  title: string;
  back?: string;
  children: ReactNode;
  nav?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <GlovoShell nav={nav} tab="khlass">
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-paper/95 px-3 py-2.5 backdrop-blur">
        {back ? (
          <button type="button" onClick={() => router.push(back)} aria-label={t("common.back")}
            className="grid h-9 w-9 place-items-center rounded-full hover:bg-line">
            <ChevronLeft size={22} className="rtl:rotate-180" />
          </button>
        ) : (
          <span className="w-2" />
        )}
        <h1 className="text-[17px] font-semibold">{title}</h1>
        <PoweredBy className="ms-auto" compact />
      </div>
      <div className={cn("px-4 pb-8 pt-4", className)}>{children}</div>
    </GlovoShell>
  );
}
