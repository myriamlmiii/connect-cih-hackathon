"use client";
/**
 * The money ribbon: Glovo · Connect · CIH treasury · Lana Cash wallet, and an orange coin travelling between them.
 * Connect instructs, the CIH group moves the money: the coin passes UNDER the Connect node, never stops in it.
 */
import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { useEffect } from "react";

import { bank, connect } from "@/config/partner";
import { formatAmount } from "@/lib/format";
import { translate } from "@/lib/i18n";
import type { Locale } from "@/lib/format";
import { NODE_ORDER, type NodeKey } from "@/lib/story/beats";
import { cn } from "@/lib/utils";

export type CoinRun = { id: number; amount: number | null; path: NodeKey[]; seconds?: number };

export const RIBBON_W = 640;
const NODE_W = 128;
const GAP = (RIBBON_W - NODE_W * 4) / 3;
const centre = (k: NodeKey) => NODE_W / 2 + NODE_ORDER.indexOf(k) * (NODE_W + GAP);

export function Ribbon({ state, lit, coin, lang }: { state: "off" | "on" | "dim"; lit: NodeKey[]; coin: CoinRun | null; lang: Locale }) {
  const controls = useAnimationControls();
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!coin) { controls.set({ opacity: 0 }); return; }
    const xs = coin.path.map(centre);
    const last = xs.length - 1;
    controls.set({ x: xs[0], opacity: 0, scale: 0.6 });
    if (reduce) { controls.set({ x: xs[last], opacity: 1, scale: 1 }); return; }
    void controls.start({
      x: xs,
      opacity: [0, 1, ...xs.slice(1).map(() => 1)],
      scale: [0.6, 1, ...xs.slice(1).map(() => 1)],
      transition: { duration: coin.seconds ?? 3, ease: "easeInOut", times: xs.map((_, i) => i / last) },
    });
  }, [coin, controls, reduce]);

  return (
    <motion.div
      className="relative"
      style={{ width: RIBBON_W, height: 150 }}
      animate={{ opacity: state === "off" ? 0 : state === "dim" ? 0.3 : 1, y: state === "off" ? 12 : 0 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      aria-hidden={state === "off"}
      data-testid="ribbon"
    >
      <div className="absolute top-[48px] h-[3px] rounded bg-line" style={{ left: NODE_W / 2, width: RIBBON_W - NODE_W }} />
      {NODE_ORDER.map((k) => (
        <Node key={k} k={k} on={lit.includes(k)} lang={lang} left={centre(k) - NODE_W / 2} />
      ))}
      <motion.div
        className="pointer-events-none absolute top-[24px] z-[5] grid h-[48px] w-[48px] place-items-center rounded-full bg-money text-[15px] font-semibold text-ink shadow-[0_8px_20px_-6px_rgb(245_165_36/0.9)] tabular-nums"
        style={{ left: -24, opacity: 0 }}
        initial={false}
        animate={controls}
        data-testid="coin"
      >
        {coin && coin.amount !== null ? formatAmount(coin.amount, "en", { decimals: false }) : ""}
      </motion.div>
    </motion.div>
  );
}

function Node({ k, on, lang, left }: { k: NodeKey; on: boolean; lang: Locale; left: number }) {
  return (
    <div className={cn("absolute top-0 flex flex-col items-center", k === "connect" ? "z-10" : "z-0")} style={{ left, width: NODE_W }}>
      <div className={cn("grid h-[96px] w-full place-items-center rounded-3xl border-2 bg-card transition-[opacity,border-color,box-shadow] duration-500",
        on ? "border-cih opacity-100 shadow-md" : "border-line opacity-50")}>
        <NodeLogo k={k} />
      </div>
      <p className={cn("mt-2 text-center text-[14px] font-medium leading-tight transition-opacity duration-500", on ? "text-ink" : "text-ink-faint")}>
        {translate(lang, `stage.nodes.${k}`)}
      </p>
    </div>
  );
}

/* Glovo: text only here. Its logo appears only inside the Glovo shell, with the disclaimer. */
function NodeLogo({ k }: { k: NodeKey }) {
  /* eslint-disable @next/next/no-img-element */
  if (k === "glovo") return <span className="text-[24px] font-bold tracking-tight text-ink">Glovo</span>;
  if (k === "connect") return <img src={connect.mark} alt="Connect" className="h-12 w-auto" />;
  if (k === "cih") return <img src={bank.logo} alt="CIH Bank" className="h-7 w-auto" />;
  return <img src={bank.lanaCash} alt="Lana Cash" className="h-12 w-auto" />;
}
