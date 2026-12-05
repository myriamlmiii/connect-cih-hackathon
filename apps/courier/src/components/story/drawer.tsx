"use client";
/** API drawer (key A): the 1–3 calls behind the current beat. Presenter notes (key P): 1–2 lines per beat. */
import { AnimatePresence, motion } from "framer-motion";

import { CALLS_BY_BEAT } from "@/lib/api-calls";
import type { Locale } from "@/lib/format";
import { translate } from "@/lib/i18n";

export function ApiDrawer({ open, beat }: { open: boolean; beat: number }) {
  const calls = CALLS_BY_BEAT[beat] ?? [];
  return (
    <AnimatePresence>
      {open && (
        <motion.aside key="drawer" className="absolute bottom-0 right-0 top-0 z-30 w-[400px] overflow-y-auto bg-[#0e2a35] p-6 text-white shadow-2xl"
          initial={{ x: 420 }} animate={{ x: 0 }} exit={{ x: 420 }} transition={{ duration: 0.35, ease: "easeOut" }} data-testid="api-drawer" aria-label="API calls">
          <p className="text-[13px] uppercase tracking-widest text-white/50">Beat {beat}</p>
          {calls.length === 0 && <p className="mt-4 text-[15px] text-white/70">No API call in this beat.</p>}
          {calls.map((c) => (
            <section key={c.method + c.path} className="mt-5 rounded-2xl bg-white/8 p-4">
              <div className="flex items-center gap-2">
                <span className="rounded bg-money px-1.5 py-0.5 text-[11px] font-bold text-ink">{c.method}</span>
                <code className="text-[14px]">{c.path}</code>
                <span className="ms-auto rounded-full bg-white/15 px-2 py-0.5 text-[10px] uppercase tracking-wide">mocked</span>
              </div>
              <p className="mt-1 text-[12px] text-white/60">{c.toolkit}</p>
              <pre className="mt-3 whitespace-pre-wrap text-[11.5px] leading-snug text-white/85" dir="ltr">{c.request.join("\n")}</pre>
              <pre className="mt-2 whitespace-pre-wrap border-t border-white/10 pt-2 text-[11.5px] leading-snug text-[#8fe0b8]" dir="ltr">{c.response.join("\n")}</pre>
            </section>
          ))}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export function Notes({ open, beat, lang }: { open: boolean; beat: number; lang: Locale }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div key="notes" className="absolute z-30 rounded-2xl bg-ink/90 p-4 text-[16px] leading-snug text-white shadow-xl" style={{ left: 590, top: 24, width: 470 }}
          initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} data-testid="notes">
          {translate(lang, `stage.notes.b${beat}`)}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
