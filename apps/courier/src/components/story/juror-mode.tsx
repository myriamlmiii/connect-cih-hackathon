"use client";
/**
 * Juror mode (?mode=juror): a phone-only page a juror opens from a QR code. One big "End shift" button triggers the payout
 * notification on their own phone; the rest is the real Connect app. Local state only (in-browser engine, no server).
 */
import { RotateCcw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { PhoneScreen } from "@/components/demo-app";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useNav } from "@/lib/nav";
import { triggerRefresh } from "@/lib/refresh";
import { useSession } from "@/lib/session";
import { playChime } from "@/lib/story/sound";

import { PhoneOverlay } from "./overlays";

export function JurorMode() {
  const { t, setLocale } = useI18n();
  const { setToken } = useSession();
  const { replace } = useNav();
  const [phase, setPhase] = useState<"lock" | "ringing" | "app">("lock");

  const prepare = useCallback(async () => {
    const r = await api.scene("payday"); // Youssef, onboarded, shift of MAD 312 confirmed by Glovo
    setToken(r.token);
    replace(r.path);
    triggerRefresh();
  }, [setToken, replace]);

  const restart = useCallback(() => { setPhase("lock"); void prepare(); }, [prepare]);
  useEffect(() => { setLocale("ary"); void prepare(); }, [prepare, setLocale]);

  return (
    <div className="fixed inset-0 flex justify-center bg-ink" data-testid="juror" data-phase={phase}>
      <div className="relative h-full w-full max-w-[430px] overflow-hidden bg-paper">
        <div className="flex h-full min-h-0 flex-col"><PhoneScreen /></div>
        {phase !== "app" && (
          <PhoneOverlay overlay={{ kind: "lock", notif: phase === "ringing", amount: 31200 }} onNotif={phase === "ringing" ? () => setPhase("app") : undefined} />
        )}
        {phase === "lock" && (
          <button type="button" data-testid="juror-end-shift"
            className="absolute inset-x-6 bottom-12 z-50 h-20 rounded-3xl bg-money text-[26px] font-semibold text-ink shadow-[0_12px_28px_-10px_rgb(245_165_36/0.95)] active:scale-[0.98]"
            onClick={() => { playChime(false); setPhase("ringing"); }}>
            {t("stage.endShift")}
          </button>
        )}
        <button type="button" aria-label="Restart" onClick={restart} data-testid="juror-restart"
          className="absolute end-3 top-3 z-50 grid h-9 w-9 place-items-center rounded-full bg-black/15 text-white/80 backdrop-blur">
          <RotateCcw size={16} />
        </button>
      </div>
    </div>
  );
}
