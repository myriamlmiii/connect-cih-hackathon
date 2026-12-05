"use client";
/**
 * Story Mode: a 16:9 stage (1280×720, scaled to any screen), keyboard driven, telling Youssef's story in 10 beats.
 * Every beat rebuilds its state from a named engine scene, so the numbers are the same on every run and every jump.
 */
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Banknote, Check, Hourglass, PiggyBank, TrendingUp, XCircle, Zap } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { PhoneScreen } from "@/components/demo-app";
import { PhoneFrame } from "@/components/phone-frame";
import { DEMO_COURIER, connect } from "@/config/partner";
import { api } from "@/lib/api";
import type { Locale } from "@/lib/format";
import { translate, useI18n } from "@/lib/i18n";
import { useNav } from "@/lib/nav";
import { triggerRefresh } from "@/lib/refresh";
import { useSession } from "@/lib/session";
import { BEATS, type NodeKey } from "@/lib/story/beats";
import { playChime } from "@/lib/story/sound";
import { cn } from "@/lib/utils";

import { ApiDrawer, Notes } from "./drawer";
import { PhoneOverlay, type Overlay } from "./overlays";
import { ClosingCard, ConsoleCards, SofacChip, Timelapse } from "./panels";
import { Ribbon, RIBBON_W, type CoinRun } from "./ribbon";

const W = 1280;
const H = 720;
const PHONE_SCALE = 0.7;
const ALL: NodeKey[] = ["glovo", "connect", "cih", "lana"];
const SHIFT_BEAT = 3; // index of "End shift"

const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** Press a button inside the phone, like a finger would. Resolves false if it never appears. */
async function tap(testId: string, dead: () => boolean): Promise<boolean> {
  for (let i = 0; i < 40; i++) {
    if (dead()) return false;
    const el = document.querySelector<HTMLElement>(`[data-testid="phone"] [data-testid="${testId}"]`);
    if (el && !(el as HTMLButtonElement).disabled) { el.click(); return true; }
    await sleep(100);
  }
  return false;
}

export function StoryStage() {
  const { setLocale } = useI18n();
  const { setToken, token } = useSession();
  const { replace } = useNav();
  const reduce = useReducedMotion();

  const [beat, setBeat] = useState(0);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [coin, setCoin] = useState<CoinRun | null>(null);
  const [lit, setLit] = useState<NodeKey[]>([]);
  const [shiftEnded, setShiftEnded] = useState(false);
  const [scale, setScale] = useState(1);
  const [stageLang] = useState<Locale>("en");
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  mutedRef.current = muted;
  const [drawer, setDrawer] = useState(false);
  const [notes, setNotes] = useState(false);
  const [weekly, setWeekly] = useState<number[]>([]);
  const [morph, setMorph] = useState(0);
  const [autoplay, setAutoplay] = useState(false);
  const phoneLang = useRef<Locale>("ary");
  const run = useRef(0);
  const coinId = useRef(0);
  const tokenRef = useRef<string | null>(null);
  tokenRef.current = token;

  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / W, window.innerHeight / H));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const send = useCallback((amount: number | null, path: NodeKey[], seconds = 3) => {
    setCoin({ id: ++coinId.current, amount, path, seconds });
  }, []);

  const enterScene = useCallback(async (name: string) => {
    const r = await api.scene(name);
    setToken(r.token);
    tokenRef.current = r.token;
    replace(r.path);
    triggerRefresh();
    return r;
  }, [setToken, replace]);

  const enter = useCallback(async (i: number) => {
    const id = ++run.current;
    const dead = () => run.current !== id;
    setBeat(i);
    setOverlay(null);
    setCoin(null);
    setLit([]);
    setShiftEnded(false);
    setLocale(phoneLang.current);
    const b = BEATS[i];
    if (b.scene) { await enterScene(b.scene); if (dead()) return; }

    if (i === 0) setOverlay({ kind: "black" });

    if (i === 2) { // the plugin: Glovo home → banner → onboarding → card
      setLit(["connect"]);
      await sleep(1400); if (dead()) return;
      await tap("banner-cta", dead); await sleep(1300);
      await tap("welcome-cta", dead); await sleep(500);
      await tap("capture-id", dead); await sleep(1700);
      await tap("next", dead); await sleep(500);
      await tap("capture-selfie", dead); await sleep(1900);
      await tap("next", dead); await sleep(1500);
      await tap("contract-accept", dead); await sleep(500);
      await tap("otp-autofill", dead); await sleep(1900);
      await tap("consent-accept", dead); await sleep(600);
      if (dead()) return;
      setLit(["connect", "lana"]);
    }

    if (i === SHIFT_BEAT) {
      setLit(ALL);
      setOverlay({ kind: "lock", notif: false, amount: 31200 });
    }

    if (i === 4) { // the jars: pour the real split of the 312
      setLit(ALL);
      const p = await api.payout(DEMO_COURIER, 1, tokenRef.current ?? "");
      if (dead()) return;
      setOverlay({ kind: "jars", total: p.amount, split: { tax: p.split.tax, cnss: p.split.cnss, savings: p.split.savings, spend: p.split.spend + p.split.guard + p.split.repayment } });
    }

    if (i === 5) { // customer cash: 312 earned − 200 held = 112
      setLit(ALL);
      send(11200, ALL, 2.6);
      await sleep(3000); if (dead()) return;
      await tap("get-paid", dead);
    }

    if (i === 6) { // time-lapse: declaration ready (2 s), then the 80k Guard (2 s)
      const w = await api.wallet(DEMO_COURIER, tokenRef.current ?? "");
      if (dead()) return;
      setWeekly(w.weekly.map((x) => x.total));
      await sleep(2400); if (dead()) return;
      await enterScene("guard");
    }

    if (i === 7) { // credit: score ring fills to 827, three reasons, then the Sofac offer
      setLit(ALL);
      const tk = tokenRef.current ?? "";
      const [p, a] = await Promise.all([api.passport(DEMO_COURIER, tk), api.advance(DEMO_COURIER, tk)]);
      if (dead()) return;
      setOverlay({ kind: "credit", score: p.score, offer: null });
      await sleep(3800); if (dead()) return;
      setOverlay({ kind: "credit", score: p.score, offer: { amount: a.amount, rateBps: a.repayment_bps } });
    }

    if (i === 8) { // the bank side: Glovo repays CIH weekly (the coin skips Connect and Lana Cash)
      setLit(["glovo", "cih"]);
      await sleep(1800); if (dead()) return;
      send(null, ["glovo", "cih"], 2.8);
    }

    if (i === 9) { // plugin proof: same module, Glovo shell → CIH Mobile shell
      replace("/khlass");
      await sleep(2600); if (dead()) return;
      setMorph((m) => m + 1);
      await sleep(350); if (dead()) return;
      replace("/cih");
    }
  }, [enterScene, replace, send, setLocale]);

  /** The juror presses "End shift": money travels, the phone rings, the courier taps, the balance counts up. */
  const endShift = useCallback(async () => {
    if (run.current === 0 || shiftEnded) return;
    const id = run.current;
    const dead = () => run.current !== id;
    setShiftEnded(true);
    send(31200, ALL, reduce ? 0.1 : 3.2);
    await sleep(reduce ? 200 : 3400); if (dead()) return;
    setOverlay({ kind: "lock", notif: true, amount: 31200 });
    playChime(mutedRef.current);
    await sleep(1800); if (dead()) return;
    setOverlay(null);
    await sleep(1200); if (dead()) return;
    await tap("get-paid", dead);
  }, [reduce, send, shiftEnded]);

  const go = useCallback((i: number) => { if (i >= 0 && i < BEATS.length) void enter(i); }, [enter]);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    setAutoplay(params.get("autoplay") === "1");
    const q = Number(params.get("beat"));
    void enter(q >= 1 && q <= BEATS.length ? q - 1 : 0);
  }, [enter]);

  // ?autoplay=1 — every beat on a timer; "End shift" is pressed for the presenter.
  useEffect(() => {
    if (!autoplay || beat >= BEATS.length - 1) return;
    const ms = [6000, 5500, 19000, 15500, 6500, 9500, 11500, 12500, 9500][beat];
    const ids: number[] = [];
    if (beat === SHIFT_BEAT) ids.push(window.setTimeout(() => void endShift(), 1500));
    ids.push(window.setTimeout(() => go(beat + 1), ms));
    return () => ids.forEach(window.clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplay, beat]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      if (k === "ArrowRight" || k === " ") {
        e.preventDefault();
        if (beat === SHIFT_BEAT && !shiftEnded) void endShift(); else go(beat + 1);
      } else if (k === "ArrowLeft") { e.preventDefault(); go(beat - 1); }
      else if (/^[1-9]$/.test(k)) go(Number(k) - 1);
      else if (k === "0") go(9);
      else if (k === "r" || k === "R") go(0);
      else if (k === "m" || k === "M") setMuted((m) => !m);
      else if (k === "l" || k === "L") { phoneLang.current = phoneLang.current === "ary" ? "en" : "ary"; setLocale(phoneLang.current); }
      else if (k === "a" || k === "A") setDrawer((v) => !v);
      else if (k === "p" || k === "P") setNotes((v) => !v);
      else if (k === "f" || k === "F") {
        if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [beat, shiftEnded, endShift, go]);

  const b = BEATS[beat];
  const caption = translate(stageLang, `stage.captions.b${beat + 1}`);
  const dur = reduce ? 0 : 0.5;

  return (
    <div className="fixed inset-0 overflow-hidden bg-paper" dir="ltr" data-testid="story" data-beat={beat + 1}>
      <div className="absolute left-1/2 top-1/2 origin-center" style={{ width: W, height: H, transform: `translate(-50%, -50%) scale(${scale})` }}>
        {/* phone, centre-left */}
        <motion.div
          className="absolute"
          style={{ left: 160, top: 10 }}
          animate={{ opacity: b.phone === "hidden" ? 0 : 1, x: b.phone === "hidden" ? -60 : 0 }}
          data-morph={morph}
          transition={{ duration: dur, ease: "easeOut" }}
          aria-hidden={b.phone === "hidden"}
        >
          <PhoneFrame fixedScale={PHONE_SCALE}>
            <motion.div key={`m${morph}`} className="flex min-h-0 flex-1 flex-col" initial={morph ? { opacity: 0, scale: 0.94 } : false} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45, ease: "easeOut" }}>
              <PhoneScreen />
            </motion.div>
            <PhoneOverlay overlay={overlay} />
          </PhoneFrame>
        </motion.div>

        {/* beat 1: the Connect logo animates in (loop draws, arrow rises) */}
        {beat === 0 && <LogoReveal reduce={!!reduce} />}

        {/* beat 2: today vs Connect */}
        {beat === 1 && <TodayVsConnect lang={stageLang} reduce={!!reduce} />}

        {/* the money ribbon, centre-right */}
        <motion.div className="absolute" style={{ left: 590, top: 250 }} animate={beat === 8 ? { x: -270, y: 190 } : { x: 0, y: 0 }} transition={{ duration: dur }}>
          <Ribbon state={b.ribbon} lit={lit} coin={coin} lang={stageLang} />
        </motion.div>

        {beat === 6 && weekly.length > 0 && <Timelapse lang={stageLang} weekly={weekly} />}
        {beat === 7 && <SofacChip lang={stageLang} />}
        {beat === 8 && <ConsoleCards lang={stageLang} />}
        {beat === 9 && <ClosingCard lang={stageLang} />}

        <ApiDrawer open={drawer} beat={beat + 1} />
        <Notes open={notes} beat={beat + 1} lang={stageLang} />

        {/* End shift: the juror's button */}
        <AnimatePresence>
          {beat === SHIFT_BEAT && !shiftEnded && (
            <motion.button
              type="button"
              key="end-shift"
              className="absolute z-20 h-16 rounded-3xl bg-money px-10 text-[22px] font-semibold text-ink shadow-[0_12px_28px_-10px_rgb(245_165_36/0.95)] active:scale-[0.98]"
              style={{ left: 590 + RIBBON_W / 2 - 110, top: 470, width: 220 }}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: dur }}
              onClick={() => void endShift()}
              data-testid="end-shift"
            >
              {translate(stageLang, "stage.endShift")}
            </motion.button>
          )}
        </AnimatePresence>

        {/* clock, top-right */}
        <AnimatePresence>
          {b.clock && (
            <motion.div className="absolute right-14 top-9 text-[40px] font-light tabular-nums text-ink-soft" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: dur }} data-testid="clock">
              18:42
            </motion.div>
          )}
        </AnimatePresence>

        {/* one caption line, ≤ 8 words */}
        <div className="absolute inset-x-0 bottom-[34px] flex justify-center px-16">
          <AnimatePresence mode="wait">
            <motion.p
              key={beat}
              className="text-center text-[42px] font-semibold leading-tight tracking-tight text-ink"
              initial={{ opacity: 0, y: reduce ? 0 : 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduce ? 0 : -8 }}
              transition={{ duration: reduce ? 0 : 0.4, ease: "easeOut" }}
              data-testid="caption"
            >
              {caption}
            </motion.p>
          </AnimatePresence>
        </div>

        {/* progress: 10 dots, nothing else */}
        <div className="absolute inset-x-0 bottom-[12px] flex justify-center gap-2.5" role="tablist" aria-label="Beats">
          {BEATS.map((_, i) => (
            <button key={i} type="button" role="tab" aria-selected={i === beat} aria-label={`Beat ${i + 1}`} onClick={() => go(i)}
              className={cn("h-2 rounded-full transition-all duration-300", i === beat ? "w-6 bg-cih" : i < beat ? "w-2 bg-cih/40" : "w-2 bg-line")} />
          ))}
        </div>
      </div>
    </div>
  );
}

function LogoReveal({ reduce }: { reduce: boolean }) {
  return (
    <div className="absolute grid place-items-center" style={{ left: 590, top: 130, width: RIBBON_W, height: 400 }} data-testid="logo-reveal">
      <div className="relative" style={{ width: 363 * 0.9, height: 310 * 0.9 }}>
        {/* eslint-disable @next/next/no-img-element */}
        <motion.img src="./brand/connect-mark-loop.png" alt="Connect" className="absolute inset-0 h-full w-full"
          initial={{ clipPath: "inset(0 100% 0 0)" }} animate={{ clipPath: "inset(0 0% 0 0)" }} transition={{ duration: reduce ? 0 : 1.4, delay: 0.3, ease: "easeInOut" }} />
        <motion.img src="./brand/connect-mark-arrow.png" alt="" className="absolute inset-0 h-full w-full"
          initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduce ? 0 : 0.8, delay: 1.5, ease: "easeOut" }} />
      </div>
      <motion.span className="-mt-6 text-[64px] font-semibold tracking-tight text-cih-deep" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduce ? 0 : 2.1, duration: reduce ? 0 : 0.6 }}>
        {connect.name}
      </motion.span>
    </div>
  );
}

function TodayVsConnect({ lang, reduce }: { lang: Locale; reduce: boolean }) {
  const t = (k: string) => translate(lang, k);
  const today = [
    { icon: Hourglass, label: t("stage.todayItems.wait") },
    { icon: Banknote, label: t("stage.todayItems.cash") },
    { icon: XCircle, label: t("stage.todayItems.loan") },
  ];
  const withC = [
    { icon: Zap, label: t("stage.connectItems.paid") },
    { icon: PiggyBank, label: t("stage.connectItems.sorted") },
    { icon: TrendingUp, label: t("stage.connectItems.credit") },
  ];
  return (
    <div className="absolute flex items-stretch justify-center gap-10" style={{ left: 0, right: 0, top: 120 }} data-testid="today-vs-connect">
      <motion.div className="w-[380px] rounded-[36px] bg-card p-8 grayscale" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 0.55, x: 0 }} transition={{ duration: reduce ? 0 : 0.5 }}>
        <p className="text-[26px] font-semibold text-ink-soft">{t("stage.today")}</p>
        <ul className="mt-6 space-y-5">
          {today.map(({ icon: Icon, label }) => (
            <li key={label} className="flex items-center gap-4 text-[24px] text-ink-soft"><Icon size={32} />{label}</li>
          ))}
        </ul>
      </motion.div>
      <motion.div className="w-[380px] rounded-[36px] border-2 border-cih bg-card p-8 shadow-xl" initial={{ opacity: 0.2, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: reduce ? 0 : 0.6, delay: reduce ? 0 : 1.0 }}>
        <p className="text-[26px] font-semibold text-cih-deep">{t("stage.withConnect")}</p>
        <ul className="mt-6 space-y-5">
          {withC.map(({ icon: Icon, label }) => (
            <li key={label} className="flex items-center gap-4 text-[24px] font-medium"><Icon size={32} className="text-money-deep" />{label}<Check size={22} className="ms-auto text-good" /></li>
          ))}
        </ul>
      </motion.div>
    </div>
  );
}
