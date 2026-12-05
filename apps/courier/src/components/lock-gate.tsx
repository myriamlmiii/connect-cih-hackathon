"use client";
/** Balances are only visible after a (mock) biometric or PIN step. The token lives in memory only. */
import { motion } from "framer-motion";
import { Delete, ScanFace, ShieldCheck } from "lucide-react";
import { useState, type ReactNode } from "react";

import { DEMO_COURIER, connect } from "@/config/partner";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

import { Button } from "./ui/button";

export function LockGate({ children }: { children: ReactNode }) {
  const { token } = useSession();
  if (token) return <>{children}</>;
  return <LockScreen />;
}

function LockScreen() {
  const { t } = useI18n();
  const { setToken } = useSession();
  const [mode, setMode] = useState<"bio" | "pin">("bio");
  const [pin, setPin] = useState("");
  const [state, setState] = useState<"idle" | "scanning" | "error">("idle");

  async function biometric() {
    setState("scanning");
    await new Promise((r) => setTimeout(r, 700));
    try {
      const { token } = await api.unlock(DEMO_COURIER, "biometric");
      setToken(token);
    } catch {
      setState("error");
    }
  }

  async function press(d: string) {
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4) {
      try {
        const { token } = await api.unlock(DEMO_COURIER, "pin", next);
        setToken(token);
      } catch {
        setState("error");
        setPin("");
      }
    }
  }

  return (
    <div className="flex flex-col items-center px-6 pb-10 pt-10 text-center" data-testid="lock-screen">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={connect.mark} alt="" className="h-14 w-auto" />
      <h2 className="mt-5 text-[22px] font-semibold">{t("lock.title")}</h2>
      <p className="mt-2 max-w-[18rem] text-[15px] text-ink-soft">{t("lock.body")}</p>

      {mode === "bio" ? (
        <>
          <motion.div
            className={cn("mt-10 grid h-28 w-28 place-items-center rounded-[32px] border-2",
              state === "scanning" ? "border-cih text-cih" : "border-line text-ink-soft")}
            animate={state === "scanning" ? { scale: [1, 1.06, 1] } : { scale: 1 }}
            transition={{ duration: 0.7 }}
          >
            {state === "scanning" ? <ShieldCheck size={48} /> : <ScanFace size={48} />}
          </motion.div>
          <Button size="lg" className="mt-10" onClick={biometric} disabled={state === "scanning"} data-testid="unlock-biometric">
            {t("lock.biometric")}
          </Button>
          <button type="button" className="mt-4 text-sm font-medium text-ink-soft underline-offset-4 hover:underline" onClick={() => setMode("pin")}>
            {t("lock.usePin")}
          </button>
        </>
      ) : (
        <>
          <div className="mt-8 flex gap-4" aria-label={t("lock.pinLabel")}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={cn("h-3.5 w-3.5 rounded-full border-2 border-ink", i < pin.length && "bg-ink")} />
            ))}
          </div>
          <p className="mt-3 h-5 text-sm text-ink-faint">{state === "error" ? t("lock.wrong") : t("lock.pinHint")}</p>
          <div className="mt-4 grid grid-cols-3 gap-3" dir="ltr">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"].map((k) =>
              k === "" ? <span key="blank" /> : (
                <button key={k} type="button" onClick={() => (k === "del" ? setPin(pin.slice(0, -1)) : press(k))}
                  aria-label={k === "del" ? t("lock.delete") : k}
                  className="grid h-16 w-16 place-items-center rounded-full bg-card text-2xl font-medium hover:bg-line">
                  {k === "del" ? <Delete size={22} /> : k}
                </button>
              ),
            )}
          </div>
          <button type="button" className="mt-5 text-sm font-medium text-ink-soft hover:underline" onClick={() => { setMode("bio"); setState("idle"); }}>
            {t("lock.useBiometric")}
          </button>
        </>
      )}
    </div>
  );
}
