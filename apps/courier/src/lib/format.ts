/** Formatting for money (centimes) and calendar dates (ISO yyyy-mm-dd, no time zone shifts). */
export type Locale = "ary" | "ar" | "en";

const intlLocale: Record<Locale, string> = { ary: "ar-MA", ar: "ar-MA", en: "en-GB" };
const currencyWord: Record<Locale, string> = { ary: "درهم", ar: "درهم", en: "MAD" };

export function formatAmount(centimes: number, locale: Locale, opts: { decimals?: boolean } = {}): string {
  const decimals = opts.decimals ?? true;
  const value = centimes / 100;
  return new Intl.NumberFormat(intlLocale[locale], {
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
    numberingSystem: "latn",
  }).format(value);
}

export function formatMoney(centimes: number, locale: Locale, opts: { decimals?: boolean } = {}): string {
  const n = formatAmount(centimes, locale, opts);
  return locale === "en" ? `${currencyWord.en} ${n}` : `${n} ${currencyWord[locale]}`;
}

export function currency(locale: Locale): string {
  return currencyWord[locale];
}

function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatDate(iso: string, locale: Locale, style: "long" | "short" | "weekday" | "day-month" = "long"): string {
  const opts: Intl.DateTimeFormatOptions =
    style === "long" ? { day: "numeric", month: "long", year: "numeric" }
    : style === "short" ? { day: "numeric", month: "short" }
    : style === "weekday" ? { weekday: "long", day: "numeric", month: "long" }
    : { day: "numeric", month: "long" };
  return new Intl.DateTimeFormat(intlLocale[locale], { ...opts, timeZone: "UTC", numberingSystem: "latn" }).format(parseISODate(iso));
}

export function percent(bps: number, locale: Locale): string {
  return new Intl.NumberFormat(intlLocale[locale], { maximumFractionDigits: 2, numberingSystem: "latn" }).format(bps / 100) + " %";
}
