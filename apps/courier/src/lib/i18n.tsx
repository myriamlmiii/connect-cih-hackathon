"use client";
/** i18n: Moroccan Darija (default, Arabic script, RTL), Arabic (RTL), English. All UI strings live in src/i18n/*.json. */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import ar from "@/i18n/ar.json";
import en from "@/i18n/en.json";
import ary from "@/i18n/ary.json";

import { formatDate, formatMoney, percent, type Locale } from "./format";

type Dict = { [k: string]: string | Dict };
const DICTS: Record<Locale, Dict> = { ary, ar, en };
const STORAGE_KEY = "khlass.locale";

type I18nCtx = {
  locale: Locale;
  dir: "ltr" | "rtl";
  setLocale: (l: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  money: (centimes: number, opts?: { decimals?: boolean }) => string;
  date: (iso: string, style?: "long" | "short" | "weekday" | "day-month") => string;
  pct: (bps: number) => string;
};

const Ctx = createContext<I18nCtx | null>(null);

function lookup(dict: Dict, key: string): string | undefined {
  let node: string | Dict | undefined = dict;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = node[part];
  }
  return typeof node === "string" ? node : undefined;
}

/** Translate outside the phone's locale (the story stage captions are English, independent of the phone language). */
export function translate(locale: Locale, key: string, vars?: Record<string, string | number>): string {
  const raw = lookup(DICTS[locale], key) ?? lookup(DICTS.en, key) ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => (name in vars ? String(vars[name]) : `{${name}}`));
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("ary");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as Locale | null;
      if (saved && saved in DICTS) setLocaleState(saved);
    } catch {
      /* storage unavailable: keep Darija */
    }
  }, []);

  const dir = locale === "en" ? "ltr" : "rtl";

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale, dir]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try {
      window.localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore */
    }
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      const raw = lookup(DICTS[locale], key) ?? lookup(DICTS.en, key) ?? key;
      if (!vars) return raw;
      return raw.replace(/\{(\w+)\}/g, (_, name: string) => (name in vars ? String(vars[name]) : `{${name}}`));
    },
    [locale],
  );

  const value = useMemo<I18nCtx>(
    () => ({
      locale,
      dir,
      setLocale,
      t,
      money: (c, opts) => formatMoney(c, locale, opts),
      date: (iso, style) => formatDate(iso, locale, style),
      pct: (bps) => percent(bps, locale),
    }),
    [locale, dir, setLocale, t],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18nCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useI18n outside I18nProvider");
  return v;
}
