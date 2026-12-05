"use client";
/** Hidden presenter controls (?presenter=1, or press "p"): fast-forward the demo without touching the phone. */
import { Banknote, CalendarCheck2, CalendarRange, FastForward, LayoutDashboard, RotateCcw, Smartphone } from "lucide-react";
import { usePathInfo, useRouter } from "@/lib/nav";
import { useEffect, useState, type ReactNode } from "react";

import { api, type DemoState } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { triggerRefresh } from "@/lib/refresh";
import { useApi } from "@/lib/use-api";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

import { LangSwitch } from "./lang-switch";
import { SCENE_NAMES, useOpenScene } from "./scene-runner";

export function PresenterPanel() {
  const { t, date, dir } = useI18n();
  const router = useRouter();
  const onConsole = usePathInfo().pathname.startsWith("/console");
  const { lock } = useSession();
  const state = useApi<DemoState>(() => api.demoState());
  const [busy, setBusy] = useState<string | null>(null);
  const openScene = useOpenScene();
  const reloadState = state.reload;
  useEffect(() => {
    const id = window.setInterval(() => void reloadState(), 2000);
    return () => window.clearInterval(id);
  }, [reloadState]);
  const [error, setError] = useState<string | null>(null);

  async function run(id: string, fn: () => Promise<unknown>, after?: () => void) {
    setBusy(id);
    setError(null);
    try {
      await fn();
      after?.();
      triggerRefresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  const s = state.data;
  return (
    <aside dir={dir} className="w-[320px] shrink-0 rounded-3xl bg-card p-5 text-ink" aria-label={t("presenter.title")} data-testid="presenter">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-semibold">{t("presenter.title")}</h2>
        <span className="text-xs text-ink-faint">{t("presenter.hint")}</span>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-paper p-3 text-sm">
        <dt className="text-ink-soft">{t("presenter.date")}</dt>
        <dd className="text-end font-medium" data-testid="demo-date">{s ? date(s.today, "long") : "…"}</dd>
        <dt className="text-ink-soft">{t("presenter.status")}</dt>
        <dd className="text-end font-medium">{s ? t(`presenter.statuses.${s.status}`) : "…"}</dd>
      </dl>

      <div className="mt-4 grid gap-2">
        <Action id="next-shift" busy={busy} icon={<FastForward size={18} />} label={t("presenter.nextShift")}
          note={t("presenter.nextShiftNote")} onClick={() => run("next-shift", () => api.presenter("next-shift"))} />
        <Action id="shift-with-cash" busy={busy} icon={<Banknote size={18} />} label={t("presenter.shiftWithCash")}
          note={t("presenter.shiftWithCashNote")} onClick={() => run("shift-with-cash", () => api.presenter("shift-with-cash"))} />
        <Action id="quarter-end" busy={busy} icon={<CalendarCheck2 size={18} />} label={t("presenter.quarterEnd")}
          note={t("presenter.quarterEndNote")} onClick={() => run("quarter-end", () => api.presenter("quarter-end"))} />
        <Action id="three-months" busy={busy} icon={<CalendarRange size={18} />} label={t("presenter.threeMonths")}
          note={t("presenter.threeMonthsNote")} onClick={() => run("three-months", () => api.presenter("three-months"), () => router.push("/khlass/passport"))} />
        <div className="mt-1 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => router.push(onConsole ? "/khlass" : "/console")} data-testid="presenter-console"
            className="flex items-center justify-center gap-2 rounded-2xl bg-ink px-3 py-3 text-[14px] font-medium text-white hover:bg-ink/90">
            {onConsole ? <Smartphone size={16} /> : <LayoutDashboard size={16} />}{onConsole ? t("presenter.phone") : t("presenter.console")}
          </button>
          <button type="button" onClick={() => router.push("/cih")} data-testid="presenter-cih"
            className="flex items-center justify-center gap-2 rounded-2xl border border-line px-3 py-3 text-[14px] font-medium hover:bg-paper">
            <Smartphone size={16} />{t("presenter.cihMobile")}
          </button>
        </div>
        <Action id="reset" busy={busy} icon={<RotateCcw size={18} />} label={t("presenter.reset")} tone="quiet"
          note={t("presenter.resetNote")}
          onClick={() => run("reset", () => api.reset(), () => { lock(); router.push("/"); })} />
      </div>
      {error && <p className="mt-3 rounded-xl bg-warn-wash p-3 text-sm text-warn" role="alert">{error}</p>}
      <label className="mt-5 block text-sm text-ink-soft" htmlFor="scene">{t("presenter.scene")}</label>
      <select id="scene" data-testid="scene-select" defaultValue=""
        onChange={(e) => { const v = e.target.value; if (v) void run(`scene-${v}`, () => openScene(v)); e.target.value = ""; }}
        className="mt-1.5 h-11 w-full rounded-2xl border border-line bg-paper px-3 text-[15px]">
        <option value="" disabled>{t("presenter.scenePick")}</option>
        {SCENE_NAMES.map((n) => <option key={n} value={n}>{t(`scenes.${n}`)}</option>)}
      </select>
      <div className="mt-5 flex items-center justify-between">
        <span className="text-sm text-ink-soft">{t("common.language")}</span>
        <LangSwitch className="bg-paper" />
      </div>
    </aside>
  );
}

function Action({ id, busy, icon, label, note, onClick, tone = "main" }: {
  id: string; busy: string | null; icon: ReactNode; label: string; note: string; onClick: () => void; tone?: "main" | "quiet";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!!busy}
      data-testid={`presenter-${id}`}
      className={cn(
        "flex items-start gap-3 rounded-2xl border p-3 text-start transition-colors disabled:opacity-60",
        tone === "main" ? "border-line hover:border-ink/30 hover:bg-paper" : "border-transparent bg-paper hover:bg-line",
      )}
    >
      <span className="mt-0.5 text-ink-soft">{icon}</span>
      <span>
        <span className="block text-[15px] font-medium">{busy === id ? "…" : label}</span>
        <span className="block text-[13px] text-ink-soft">{note}</span>
      </span>
    </button>
  );
}
