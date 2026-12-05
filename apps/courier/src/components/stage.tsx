"use client";
import { useEffect, useState } from "react";

import { partner } from "@/config/partner";
import { useI18n } from "@/lib/i18n";
import { usePathInfo } from "@/lib/nav";
import ConsoleScreen from "@/screens/console";

import { PhoneScreen } from "./demo-app";
import { PhoneFrame } from "./phone-frame";
import { PresenterPanel } from "./presenter-panel";
import { SceneRunner } from "./scene-runner";

const KEY = "khlass.presenter.hidden";

export function Stage() {
  const { t } = useI18n();
  const { pathname } = usePathInfo();
  const [presenter, setPresenter] = useState(true);

  useEffect(() => {
    try { setPresenter(window.sessionStorage.getItem(KEY) !== "1"); } catch { /* ignore */ }
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA")) return;
      if (e.key.toLowerCase() === "p" && !e.metaKey && !e.ctrlKey) {
        setPresenter((v) => {
          try { window.sessionStorage.setItem(KEY, v ? "1" : "0"); } catch { /* ignore */ }
          return !v;
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const consoleView = pathname.startsWith("/console");
  return (
    <div className="flex min-h-dvh flex-col" dir="ltr" data-screen={pathname} data-testid="stage">
      <SceneRunner />
      <p className="bg-ink px-4 py-1.5 text-center text-[12px] text-white/80" data-testid="concept-banner">{t("common.conceptBanner")}</p>
      {consoleView ? (
        <div className="flex flex-1 items-start gap-6 p-4 lg:p-8">
          <div className="min-w-0 flex-1"><ConsoleScreen /></div>
          {presenter && <PresenterPanel />}
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center gap-10 p-4">
          <div className="flex flex-col items-center gap-3">
            <PhoneFrame reserveWidth={presenter ? 360 : 0}><PhoneScreen /></PhoneFrame>
            <p className="text-xs text-ink-soft">{partner.disclaimer}</p>
          </div>
          {presenter && <PresenterPanel />}
        </div>
      )}
    </div>
  );
}
