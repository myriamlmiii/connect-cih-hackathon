/**
 * Browser-only demo engine. A faithful TypeScript port of the Khlass backend (services/api) so the pitch demo
 * runs as a static page with no server. Same rules (config/rules.json), same integer-centime money maths,
 * same scripted timeline. The Python backend remains the reference implementation for the hackathon build.
 */
import rulesJson from "@/config/rules.json";

import type {
  Advance, AvailableShift, CihMobile, ConsoleData, Declaration, DemoState, GlovoToday, Guard, KhlassStatus,
  Passport, Payout, Profile, SplitSettings, Wallet,
} from "./api";
import { ApiError } from "./errors";

// ------------------------------------------------------------------ rules (bps, centimes)
const R = {
  tax: rulesJson.tax.rate_bps_by_activity.services,
  cnssBps: rulesJson.cnss.percent_bps,
  cnssProvisional: rulesJson.cnss.provisional,
  threshold: rulesJson.threshold_80k.per_client_annual_centimes,
  withholding: rulesJson.threshold_80k.withholding_rate_bps,
  guardMinDays: rulesJson.threshold_80k.min_history_days,
  savingsDefault: rulesJson.savings.default_bps,
  savingsMin: rulesJson.savings.min_bps,
  savingsMax: rulesJson.savings.max_bps,
  repayment: rulesJson.advance.repayment_bps,
  advanceLimit: rulesJson.advance.first_limit_centimes,
  advanceFee: rulesJson.advance.fee_bps,
  advanceMinWeeks: rulesJson.advance.min_history_weeks,
};
const START = "2027-01-04";
const Q1_TARGET = 2_100_000;
const PID = "GLV-4521";

// ------------------------------------------------------------------ dates (ISO yyyy-mm-dd, UTC)
const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => iso(new Date(toDate(s).getTime() + n * 86_400_000));
const diffDays = (a: string, b: string) => Math.round((toDate(a).getTime() - toDate(b).getTime()) / 86_400_000);
const weekday = (s: string) => (toDate(s).getUTCDay() + 6) % 7; // Monday = 0
const weekStart = (s: string) => addDays(s, -weekday(s));
const year = (s: string) => Number(s.slice(0, 4));
const month = (s: string) => Number(s.slice(5, 7));
const quarterOf = (s: string) => Math.floor((month(s) - 1) / 3) + 1;
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const quarterBounds = (y: number, q: number): [string, string] => {
  const sm = 3 * (q - 1) + 1;
  const em = sm + 2;
  return [`${y}-${String(sm).padStart(2, "0")}-01`, `${y}-${String(em).padStart(2, "0")}-${lastDay(y, em)}`];
};
const deadline = (y: number, q: number) => {
  const em = 3 * q + 1;
  const yy = em === 13 ? y + 1 : y;
  const mm = em === 13 ? 1 : em;
  return `${yy}-${String(mm).padStart(2, "0")}-${lastDay(yy, mm)}`;
};

// ------------------------------------------------------------------ money
const bps = (amount: number, rate: number) => Math.floor((amount * rate) / 10_000);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

// deterministic PRNG (mulberry32) seeded by day
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const dayRng = (d: string) => rng(4521 * 7919 + diffDays(d, "2000-01-01"));
const randInt = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

// ------------------------------------------------------------------ state
type Split = { tax: number; cnss: number; repayment: number; guard: number; savings: number; spend: number };
type ShiftRec = {
  shift_id: string; work_date: string; orders: number; earnings: number; customer_cash_held: number; withholding: number;
  taxable: number; advance: number; owed_to_platform: number; status: "available" | "paid" | "no_advance"; settled: boolean;
};
type PlatformShift = { shift_id: string; work_date: string; orders: number; earnings: number; cash: number; sent: boolean };
type PayoutRec = { payout_id: number; shift_id: string; paid_on: string; amount: number; transfer_id: string; split: Split };
type LedgerRec = { date: string; pot: "tax" | "cnss" | "guard" | "savings" | "spend"; amount: number; kind: string };
type BankTx = { date: string; amount: number; label: string; channel: string };
type DeclRec = {
  year: number; quarter: number; turnover: number; taxable: number; tax_due: number; status: "draft" | "confirmed" | "paid";
  confirmed_on: string | null; paid_on: string | null; payment_id: string | null;
};
type LoanRec = {
  loan_id: string; amount: number; fee: number; outstanding: number; status: "offered" | "active" | "repaid";
  accepted_on: string | null; repaid: number[];
};
type State = {
  today: string; seq: number;
  courier: { status: string; savings_bps: number; split_configured: boolean; rib: string | null; account_id: string | null; first_activity: string | null };
  platform: PlatformShift[]; shifts: ShiftRec[]; payouts: PayoutRec[]; ledger: LedgerRec[]; bank: BankTx[];
  decls: DeclRec[]; loan: LoanRec | null; tokens: string[];
};

const STORAGE = "khlass.demo.v1";
let S: State = fresh();

function fresh(): State {
  return {
    today: START, seq: 0,
    courier: { status: "invited", savings_bps: R.savingsDefault, split_configured: false, rib: null, account_id: null, first_activity: null },
    platform: [{ shift_id: `${PID}-20270104`, work_date: START, orders: 14, earnings: 31_200, cash: 0, sent: false }],
    shifts: [], payouts: [], ledger: [], bank: [], decls: [], loan: null, tokens: [],
  };
}
function save() {
  try { window.localStorage.setItem(STORAGE, JSON.stringify(S)); } catch { /* storage unavailable: memory only */ }
}
function load() {
  try {
    const raw = window.localStorage.getItem(STORAGE);
    if (raw) S = JSON.parse(raw) as State;
  } catch { /* ignore */ }
}
if (typeof window !== "undefined") load();

const next = (p: string) => `${p}-${String(++S.seq).padStart(6, "0")}`;
const fail = (code: string, message: string, status = 409): never => { throw new ApiError(code, message, status); };
const delay = <T,>(v: T, ms = 140) => new Promise<T>((res) => setTimeout(() => res(v), ms));

// ------------------------------------------------------------------ queries
const pots = () => {
  const out = { tax: 0, cnss: 0, guard: 0, savings: 0, spend: 0 };
  for (const l of S.ledger) out[l.pot] += l.amount;
  return out;
};
const allocated = (pot: LedgerRec["pot"], y?: number) =>
  sum(S.ledger.filter((l) => l.pot === pot && l.kind === "allocation" && (y === undefined || year(l.date) === y)).map((l) => l.amount));
const balance = () => sum(S.bank.map((t) => t.amount));
const requireConsent = () => { if (S.courier.status !== "consented") fail("NO_CONSENT", "Connect is not active for this courier"); };
const requireToken = (token: string) => { if (!S.tokens.includes(token)) fail("LOCKED", "Unlock Khlass to see balances", 401); };

// ------------------------------------------------------------------ guard (80k)
function project(today: string, firstActivity: string, ytd: number) {
  const y = year(today);
  const start = firstActivity > `${y}-01-01` ? firstActivity : `${y}-01-01`;
  const days = diffDays(today, start) + 1;
  const base = { year: y, ytd_turnover: ytd, threshold: R.threshold, days_observed: Math.max(days, 0),
    withholding_rate_bps: R.withholding, tax_rate_bps: R.tax };
  if (ytd >= R.threshold) return { ...base, status: "crossed" as const, projected_annual: ytd, crossing_date: null, projected_excess: ytd - R.threshold, reserve_target: 0 };
  if (days < R.guardMinDays || ytd <= 0) return { ...base, status: "learning" as const, projected_annual: null, crossing_date: null, projected_excess: 0, reserve_target: 0 };
  const remaining = diffDays(`${y}-12-31`, today);
  const projected = ytd + Math.floor((ytd * remaining) / days);
  if (projected <= R.threshold) return { ...base, status: "safe" as const, projected_annual: projected, crossing_date: null, projected_excess: 0, reserve_target: 0 };
  const toCross = Math.ceil(((R.threshold - ytd) * days) / ytd);
  const excess = projected - R.threshold;
  return { ...base, status: "will_cross" as const, projected_annual: projected, crossing_date: addDays(today, toCross),
    projected_excess: excess, reserve_target: bps(excess, R.withholding - R.tax) };
}
type Projection = ReturnType<typeof project>;
const reserveForShift = (p: Projection, reserved: number, earnings: number) => {
  if (p.status !== "will_cross" || earnings <= 0) return 0;
  const remaining = Math.max(p.reserve_target - reserved, 0);
  if (!remaining) return 0;
  const room = Math.max(p.threshold - p.ytd_turnover, earnings);
  return Math.min(remaining, Math.floor((remaining * earnings) / room));
};

// ------------------------------------------------------------------ platform → Khlass
function receiveShift(ps: PlatformShift) {
  if (S.shifts.some((s) => s.shift_id === ps.shift_id)) return;
  const y = year(ps.work_date);
  const ytdBefore = sum(S.shifts.filter((s) => year(s.work_date) === y).map((s) => s.earnings));
  const above = Math.max(ps.earnings - Math.max(R.threshold - ytdBefore, 0), 0);
  const withholding = bps(above, R.withholding);
  const raw = ps.earnings - ps.cash - withholding;
  S.shifts.push({
    shift_id: ps.shift_id, work_date: ps.work_date, orders: ps.orders, earnings: ps.earnings, customer_cash_held: ps.cash,
    withholding, taxable: ps.earnings - above, advance: Math.max(raw, 0), owed_to_platform: Math.max(-raw, 0),
    status: raw > 0 ? "available" : "no_advance", settled: false,
  });
  if (!S.courier.first_activity || ps.work_date < S.courier.first_activity) S.courier.first_activity = ps.work_date;
}
function sendUnsent() {
  if (S.courier.status !== "consented") return;
  for (const ps of S.platform.filter((p) => !p.sent).sort((a, b) => a.work_date.localeCompare(b.work_date))) {
    receiveShift(ps);
    ps.sent = true;
  }
}

function earlyWarning(): boolean {
  // income of the last 3 weeks at least 40% below the 8 weeks before
  const end = weekStart(S.today);
  const weekly = (k: number) => sum(S.shifts.filter((s) => weekStart(s.work_date) === addDays(end, -7 * k)).map((s) => s.earnings));
  const recent = sum([1, 2, 3].map(weekly)) / 3;
  const base = sum([4, 5, 6, 7, 8, 9, 10, 11].map(weekly)) / 8;
  return base > 0 && recent <= base * 0.6;
}

function claim(shiftId: string): PayoutRec {
  const sh = S.shifts.find((s) => s.shift_id === shiftId) ?? fail("SHIFT_NOT_FOUND", "No such shift", 404);
  if (sh.status === "paid") return S.payouts.find((p) => p.shift_id === shiftId)!;
  if (sh.status !== "available") fail("NOTHING_TO_PAY", "Nothing to advance for this shift");
  const counted = [...S.shifts.filter((s) => s.status === "paid" || s.status === "no_advance"), sh];
  const taxDue = Math.max(bps(sum(counted.map((s) => s.taxable)), R.tax) - allocated("tax"), 0);
  const cnssDue = Math.max(bps(sum(counted.map((s) => s.earnings)), R.cnssBps) - allocated("cnss"), 0);
  const y = year(sh.work_date);
  const ytdBefore = sum(counted.filter((s) => year(s.work_date) === y && s.shift_id !== sh.shift_id).map((s) => s.earnings));
  const p = project(sh.work_date, S.courier.first_activity ?? sh.work_date, ytdBefore);
  const guardDue = reserveForShift(p, allocated("guard", y), sh.earnings);
  const loan = S.loan?.status === "active" ? S.loan : null;
  const repaymentDue = loan && !earlyWarning() ? Math.min(bps(sh.advance, R.repayment), loan.outstanding) : 0;

  let left = sh.advance;
  const take = (want: number) => { const v = Math.min(want, left); left -= v; return v; };
  const tax = take(taxDue);
  const cnss = take(cnssDue);
  const repayment = take(repaymentDue);
  const guard = take(guardDue);
  const savings = bps(left, S.courier.savings_bps);
  const split: Split = { tax, cnss, repayment, guard, savings, spend: left - savings };

  const transfer_id = next("TRF");
  S.bank.push({ date: sh.work_date, amount: sh.advance, label: "Khlass Daba — Glovo", channel: "Virement instantané" });
  for (const pot of ["tax", "cnss", "guard", "savings", "spend"] as const) {
    if (split[pot]) S.ledger.push({ date: sh.work_date, pot, amount: split[pot], kind: "allocation" });
  }
  if (repayment && loan) {
    S.bank.push({ date: sh.work_date, amount: -repayment, label: "Sofac — remboursement avance", channel: "Prélèvement" });
    loan.outstanding -= repayment;
    loan.repaid.push(repayment);
    if (loan.outstanding === 0) loan.status = "repaid";
  }
  const payout: PayoutRec = { payout_id: S.payouts.length + 1, shift_id: sh.shift_id, paid_on: sh.work_date, amount: sh.advance, transfer_id, split };
  S.payouts.push(payout);
  sh.status = "paid";
  return payout;
}
const claimAll = () => {
  if (S.courier.status !== "consented") return;
  for (const s of S.shifts.filter((x) => x.status === "available").sort((a, b) => a.work_date.localeCompare(b.work_date))) claim(s.shift_id);
};

// ------------------------------------------------------------------ simulator (fake Glovo backend)
const nextWorkDay = (d: string) => { let n = addDays(d, 1); while (weekday(n) === 6) n = addDays(n, 1); return n; };
function generatedDay(d: string): [number, number, number] {
  const r = dayRng(d);
  const busy = weekday(d) === 4 || weekday(d) === 5 ? 1.25 : 1;
  const orders = Math.max(6, Math.round(randInt(r, 10, 17) * busy));
  let earnings = 0;
  for (let i = 0; i < orders; i++) earnings += randInt(r, 1650, 2350);
  const cash = r() < 0.3 ? Math.min(Math.floor((earnings * 6) / 10), randInt(r, 40, 180) * 100) : 0;
  return [orders, earnings, cash];
}
function addPlatformDay(d: string, orders: number, earnings: number, cash: number) {
  S.platform.push({ shift_id: `${PID}-${d.replaceAll("-", "")}`, work_date: d, orders, earnings, cash, sent: false });
  S.today = d;
}
function fastForward(until: string, target?: number, slow = false) {
  const days: string[] = [];
  let d = S.today;
  for (;;) {
    d = nextWorkDay(d);
    if (d > until) break;
    if (dayRng(d)() < 0.14) continue;
    days.push(d);
  }
  const gen = days.map((day) => [day, ...generatedDay(day)] as [string, number, number, number]);
  if (slow) for (const g of gen) { g[2] = Math.floor(g[2] * 0.55); g[3] = Math.min(g[3], Math.floor(g[2] * 0.6)); }
  if (target !== undefined && gen.length) {
    const [qs, qe] = quarterBounds(year(until), quarterOf(until));
    const soFar = sum(S.platform.filter((p) => p.work_date >= qs && p.work_date <= qe).map((p) => p.earnings));
    const idx = gen.map((g, i) => (g[0] >= qs && g[0] <= qe ? i : -1)).filter((i) => i >= 0);
    const remaining = target - soFar;
    const rawTotal = sum(idx.map((i) => gen[i][2]));
    if (idx.length && remaining > 0 && rawTotal > 0) {
      const scaled = idx.map((i) => Math.floor((gen[i][2] * remaining) / rawTotal));
      scaled[scaled.length - 1] += remaining - sum(scaled);
      idx.forEach((i, k) => { gen[i][2] = scaled[k]; gen[i][3] = Math.min(gen[i][3], Math.floor((scaled[k] * 6) / 10)); });
    }
  }
  claimAll();
  for (const [day, orders, earnings, cash] of gen) {
    addPlatformDay(day, orders, earnings, cash);
    sendUnsent();
    claimAll();
  }
  S.today = until;
}

// ------------------------------------------------------------------ views
const shiftView = (s: ShiftRec): AvailableShift => ({
  shift_id: s.shift_id, work_date: s.work_date, orders: s.orders, earnings: s.earnings,
  customer_cash_held: s.customer_cash_held, withholding: s.withholding, advance: s.advance,
});
function guardView(): Guard {
  const y = year(S.today);
  const ytd = sum(S.shifts.filter((s) => year(s.work_date) === y && s.work_date <= S.today).map((s) => s.earnings));
  const p = project(S.today, S.courier.first_activity ?? S.today, ytd);
  return { ...p, client: "Glovo", min_days: R.guardMinDays, reserved: allocated("guard", y), reserve_balance: pots().guard,
    progress_bps: Math.min(10_000, Math.floor((ytd * 10_000) / R.threshold)) };
}
function readyDeclaration() {
  const q = quarterOf(S.today);
  const [, qe] = quarterBounds(year(S.today), q);
  const [y, qq] = S.today === qe ? [year(S.today), q] : q > 1 ? [year(S.today), q - 1] : [year(S.today) - 1, 4];
  const [s, e] = quarterBounds(y, qq);
  const shifts = S.shifts.filter((x) => x.work_date >= s && x.work_date <= e);
  if (!shifts.length) return null;
  const decl = S.decls.find((d) => d.year === y && d.quarter === qq);
  if (decl?.status === "paid") return null;
  const taxDue = decl && decl.status !== "draft" ? decl.tax_due : bps(sum(shifts.map((x) => x.taxable)), R.tax);
  return { year: y, quarter: qq, status: decl?.status ?? "draft", tax_due: taxDue, already_saved: pots().tax >= taxDue };
}
function declFigures(y: number, q: number) {
  const [s, e] = quarterBounds(y, q);
  const shifts = S.shifts.filter((x) => x.work_date >= s && x.work_date <= e);
  const turnover = sum(shifts.map((x) => x.earnings));
  const taxable = sum(shifts.map((x) => x.taxable));
  return { turnover, taxable, tax_due: bps(taxable, R.tax), n: shifts.length };
}
function getDecl(y: number, q: number): DeclRec {
  let d = S.decls.find((x) => x.year === y && x.quarter === q);
  const f = declFigures(y, q);
  if (!d) {
    d = { year: y, quarter: q, turnover: f.turnover, taxable: f.taxable, tax_due: f.tax_due, status: "draft", confirmed_on: null, paid_on: null, payment_id: null };
    S.decls.push(d);
  } else if (d.status === "draft") Object.assign(d, { turnover: f.turnover, taxable: f.taxable, tax_due: f.tax_due });
  return d;
}
function declView(d: DeclRec): Declaration {
  const [s, e] = quarterBounds(d.year, d.quarter);
  const t = pots().tax;
  return {
    year: d.year, quarter: d.quarter, period_start: s, period_end: e, status: d.status, turnover: d.turnover,
    taxable_turnover: d.taxable, withheld_turnover: d.turnover - d.taxable, tax_rate_bps: R.tax, tax_due: d.tax_due,
    deadline: deadline(d.year, d.quarter), shifts: declFigures(d.year, d.quarter).n, tax_pot: t, already_saved: t >= d.tax_due,
    confirmed_on: d.confirmed_on, paid_on: d.paid_on, payment_id: d.payment_id, portal: "Portail auto-entrepreneur — Barid Al-Maghrib",
  };
}
function requireReady(y: number, q: number) {
  const r = readyDeclaration();
  const existing = S.decls.find((d) => d.year === y && d.quarter === q);
  if (existing?.status === "paid") return;
  if (!r || r.year !== y || r.quarter !== q) fail("NOT_READY", "This quarter is not finished yet");
}

// ------------------------------------------------------------------ income passport (explainable score)
function passport(): Passport {
  const end = weekStart(S.today);
  const weeks = Array.from({ length: 26 }, (_, i) => addDays(end, -7 * i));
  const first = S.courier.first_activity ?? S.today;
  const observedWeeks = weeks.filter((w) => addDays(w, 6) >= first);
  const paidWeeks = observedWeeks.filter((w) => S.payouts.some((p) => weekStart(p.paid_on) === w)).length;
  const weekly = observedWeeks.slice(0, 12).map((w) => sum(S.shifts.filter((s) => weekStart(s.work_date) === w).map((s) => s.earnings)));
  const avg = weekly.length ? sum(weekly) / weekly.length : 0;
  const sd = weekly.length ? Math.sqrt(sum(weekly.map((x) => (x - avg) ** 2)) / weekly.length) : 0;
  const cv = avg ? sd / avg : 1;
  const months = Math.max(0, Math.round(diffDays(S.today, first) / 30.4));
  const savings = pots().savings;
  const declsOnTime = S.decls.filter((d) => d.status === "paid" && d.paid_on && d.paid_on <= deadline(d.year, d.quarter)).length;
  const platform = sum(S.shifts.map((s) => s.earnings));
  const qrTips = Math.round(platform * 0.035);
  const loggedCash = Math.round(platform * 0.05);

  // transparent contributions (points) — the hackathon build replaces this with a trained model + SHAP values
  const regularity = observedWeeks.length ? Math.round(170 * (paidWeeks / observedWeeks.length)) : 0;
  const tenure = Math.round(Math.min(months, 12) * 9);
  const level = Math.round(Math.min(avg / 200_000, 1) * 80);
  const stability = Math.round(Math.max(0, 1 - cv) * 70);
  const saving = Math.round(Math.min(savings / 300_000, 1) * 55);
  const compliance = Math.min(declsOnTime, 2) * 25;
  const cashPenalty = -Math.round((loggedCash / (platform + qrTips + loggedCash || 1)) * 60);
  const contributions = [
    { key: "regularity", points: regularity, value: `${paidWeeks}/${observedWeeks.length}` },
    { key: "tenure", points: tenure, value: String(months) },
    { key: "level", points: level, value: String(Math.round(avg)) },
    { key: "stability", points: stability, value: String(Math.round(cv * 100)) },
    { key: "savings", points: saving, value: String(savings) },
    { key: "declarations", points: compliance, value: String(declsOnTime) },
    { key: "cash", points: cashPenalty, value: String(loggedCash) },
  ].sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
  const score = Math.max(300, Math.min(900, 420 + sum(contributions.map((c) => c.points))));
  const eligible = observedWeeks.length >= R.advanceMinWeeks && score >= 650;
  return {
    score, band: score >= 750 ? "A" : score >= 650 ? "B" : score >= 550 ? "C" : "D", weeks_observed: observedWeeks.length,
    paid_weeks: paidWeeks, avg_weekly: Math.round(avg), months_active: months, contributions,
    sources: { platform, qr_tips: qrTips, logged_cash: loggedCash },
    eligible, offer_amount: eligible ? R.advanceLimit : 0, min_weeks: R.advanceMinWeeks,
  };
}

function advanceView(): Advance {
  const p = passport();
  const amount = R.advanceLimit;
  const fee = Math.round((amount * R.advanceFee) / 10_000);
  const l = S.loan;
  const examples = [30_000, 10_000, 0].map((pay) => ({ payout: pay, repayment: bps(pay, R.repayment) }));
  return {
    eligible: p.eligible, amount, fee, total: amount + fee, repayment_bps: R.repayment, purpose: "scooter_repair",
    garage: "Moto Atlas, Casablanca", examples,
    loan: l ? { loan_id: l.loan_id, status: l.status, outstanding: l.outstanding, repaid_total: sum(l.repaid),
      last_repayments: l.repaid.slice(-5), accepted_on: l.accepted_on } : null,
  };
}

// ------------------------------------------------------------------ presenter + scenes
const RIB = "230780000000577588888082";
function presenterSync(action: string) {
  if (action === "next-shift") {
    const d = nextWorkDay(S.today);
    const [o, e] = generatedDay(d);
    addPlatformDay(d, o, e, 0);
    sendUnsent();
  } else if (action === "shift-with-cash") {
    const d = nextWorkDay(S.today);
    const hasCash = S.platform.some((p) => p.cash > 0);
    const [o, e] = hasCash ? generatedDay(d) : [13, 31_200];
    addPlatformDay(d, o, e, hasCash ? Math.min(Math.floor((e * 6) / 10), 15_000) : 20_000);
    sendUnsent();
  } else if (action === "quarter-end" || action === "three-months") {
    const q = quarterOf(S.today);
    let [, qe] = quarterBounds(year(S.today), q);
    if (S.today === qe) qe = quarterBounds(q < 4 ? year(S.today) : year(S.today) + 1, q < 4 ? q + 1 : 1)[1];
    fastForward(qe, quarterOf(qe) === 1 ? Q1_TARGET : undefined);
  } else if (action === "slow-weeks") {
    fastForward(addDays(S.today, 21), undefined, true);
  } else fail("UNKNOWN_ACTION", action, 404);
}
function onboardSync(splitDone: boolean) {
  S.courier.account_id = next("ACC");
  S.courier.rib = RIB;
  S.courier.status = "consented";
  S.courier.split_configured = splitDone;
  sendUnsent();
}
function payReadyDeclaration() {
  const r = readyDeclaration();
  if (!r) return;
  const d = getDecl(r.year, r.quarter);
  S.ledger.push({ date: S.today, pot: "tax", amount: -d.tax_due, kind: "tax_payment" });
  S.bank.push({ date: S.today, amount: -d.tax_due, label: `Portail auto-entrepreneur — T${d.quarter} ${d.year}`, channel: "Carte CIH" });
  Object.assign(d, { status: "paid", confirmed_on: S.today, paid_on: S.today, payment_id: next("CRD") });
}
function acceptAdvanceSync() {
  const fee = Math.round((R.advanceLimit * R.advanceFee) / 10_000);
  S.loan = { loan_id: next("LOAN"), amount: R.advanceLimit, fee, outstanding: R.advanceLimit + fee, status: "active", accepted_on: S.today, repaid: [] };
}

type Scene = { name: string; path: string; steps: string[] };
/** Each scene = the steps from a fresh Monday 4 January, in order. Same clicks, same numbers, every time. */
export const SCENES: Scene[] = [
  { name: "home", path: "/", steps: [] },
  { name: "onboarding", path: "/khlass/welcome", steps: [] },
  { name: "split", path: "/khlass/split", steps: ["onboard"] },
  { name: "payday", path: "/khlass", steps: ["onboard", "split"] },
  { name: "receipt", path: "/khlass/payout?id=1", steps: ["onboard", "split", "claim"] },
  { name: "cash-day", path: "/khlass", steps: ["onboard", "split", "claim", "cash"] },
  { name: "pots", path: "/khlass", steps: ["onboard", "split", "claim", "cash", "claim"] },
  { name: "declaration", path: "/khlass/declaration", steps: ["onboard", "split", "claim", "cash", "claim", "quarter"] },
  { name: "guard", path: "/khlass/guard", steps: ["onboard", "split", "claim", "cash", "claim", "quarter", "pay"] },
  { name: "passport", path: "/khlass/passport", steps: ["onboard", "split", "claim", "cash", "claim", "quarter", "pay", "quarter"] },
  { name: "advance", path: "/khlass/advance", steps: ["onboard", "split", "claim", "cash", "claim", "quarter", "pay", "quarter"] },
  { name: "repayment", path: "/khlass/payout?id=last", steps: ["onboard", "split", "claim", "cash", "claim", "quarter", "pay", "quarter", "accept", "next", "claim"] },
  { name: "console", path: "/console", steps: ["onboard", "split", "claim", "cash", "claim", "quarter", "pay", "quarter", "accept", "next", "claim"] },
  { name: "cih-mobile", path: "/cih", steps: ["onboard", "split", "claim", "cash", "claim", "quarter", "pay", "quarter", "accept", "next", "claim"] },
];

function buildScene(name: string) {
  const scene = SCENES.find((s) => s.name === name) ?? fail("UNKNOWN_SCENE", `Unknown scene ${name}`, 404);
  S = fresh();
  for (const step of scene.steps) {
    if (step === "onboard") onboardSync(false);
    else if (step === "split") S.courier.split_configured = true;
    else if (step === "claim") claimAll();
    else if (step === "cash") presenterSync("shift-with-cash");
    else if (step === "next") presenterSync("next-shift");
    else if (step === "quarter") presenterSync("quarter-end");
    else if (step === "pay") payReadyDeclaration();
    else if (step === "accept") acceptAdvanceSync();
  }
  const token = Math.random().toString(36).slice(2);
  S.tokens.push(token);
  const path = scene.path.replace("id=last", `id=${S.payouts.length}`);
  return { name: scene.name, path, token };
}

// ------------------------------------------------------------------ public API (same surface as the HTTP client)
const out = <T,>(fn: () => T, ms?: number): Promise<T> => {
  try {
    const v = fn();
    save();
    return delay(v, ms);
  } catch (e) {
    return Promise.reject(e);
  }
};

const demoState = (): DemoState => ({ today: S.today, courier_id: "youssef", platform_courier_id: PID, status: S.courier.status, split_configured: S.courier.split_configured });

export const engine = {
  demoState: () => out(demoState, 0),
  reset: () => out(() => { S = fresh(); return demoState(); }),
  presenter: (action: string) => out(() => { presenterSync(action); return { action, result: null, state: demoState() }; }, 220),

  /** Rebuild the exact state of a named demo moment and return the screen to open (for links like #declaration). */
  scene: (name: string) => out(() => buildScene(name), 120),
  scenes: () => SCENES.map((s) => s.name),

  glovoToday: (_pid: string) => out((): GlovoToday => {
    const shift = S.platform.find((p) => p.work_date === S.today);
    const ws = weekStart(S.today);
    return { date: S.today, orders: shift?.orders ?? 0, earnings: shift?.earnings ?? 0, customer_cash_held: shift?.cash ?? 0,
      week_earnings: sum(S.platform.filter((p) => p.work_date >= ws && p.work_date <= S.today).map((p) => p.earnings)), shift_done: !!shift };
  }, 60),
  khlassStatus: (_pid: string) => out((): KhlassStatus => ({
    enrolled: S.courier.status === "consented", last_payout_sent_on: S.payouts.length ? S.payouts[S.payouts.length - 1].paid_on : null,
  }), 60),

  profile: (_cid: string) => out((): Profile => ({ id: "youssef", first_name: "Youssef", last_name: "El Amrani", status: S.courier.status,
    split_configured: S.courier.split_configured, rib: S.courier.rib, platform_courier_id: PID, today: S.today }), 60),
  identity: (_cid: string) => out(() => { if (S.courier.status === "invited") S.courier.status = "identity_checked"; return { status: S.courier.status }; }),
  otp: (_cid: string, code: string) => out(() => {
    if (S.courier.status === "invited") fail("KYC_REQUIRED", "Identity check first");
    if (!/^\d{6}$/.test(code)) fail("OTP_INVALID", "Enter the 6-digit code", 422);
    if (!S.courier.account_id) {
      S.courier.account_id = next("ACC");
      S.courier.rib = "230780000000577588888082";
      if (S.courier.status === "identity_checked") S.courier.status = "account_open";
    }
    return { account_id: S.courier.account_id!, rib: S.courier.rib! };
  }, 600),
  consent: (_cid: string) => out(() => {
    if (!S.courier.account_id) fail("ACCOUNT_REQUIRED", "Open the account first");
    S.courier.status = "consented";
    sendUnsent();
    return { status: "consented" };
  }),
  split: (_cid: string) => out((): SplitSettings => ({ tax_rate_bps: R.tax, activity: "services", cnss_mode: "percent", cnss_rate_bps: R.cnssBps,
    cnss_fixed_monthly: null, cnss_provisional: R.cnssProvisional, savings_bps: S.courier.savings_bps, savings_min_bps: R.savingsMin,
    savings_max_bps: R.savingsMax, split_configured: S.courier.split_configured }), 60),
  saveSplit: (cid: string, savingsBps: number) => out(() => {
    if (savingsBps < R.savingsMin || savingsBps > R.savingsMax || savingsBps % 100) fail("SAVINGS_OUT_OF_RANGE", "Invalid savings", 422);
    S.courier.savings_bps = savingsBps;
    S.courier.split_configured = true;
    return null;
  }).then(() => engine.split(cid)),
  unlock: (_cid: string, method: "pin" | "biometric", pin?: string) => out(() => {
    if (method === "pin" && pin !== "1234") fail("PIN_INVALID", "Wrong code", 401);
    const token = Math.random().toString(36).slice(2);
    S.tokens.push(token);
    return { token };
  }),

  wallet: (_cid: string, token: string) => out((): Wallet => {
    requireToken(token);
    requireConsent();
    const ws = weekStart(S.today);
    const weeks = Array.from({ length: 8 }, (_, i) => addDays(ws, -7 * (7 - i)));
    const q = quarterOf(S.today);
    const [qs, qe] = quarterBounds(year(S.today), q);
    const p = pots();
    const shiftsById = new Map(S.shifts.map((s) => [s.shift_id, s]));
    return {
      today: S.today, courier: { first_name: "Youssef", rib: S.courier.rib!, account_id: S.courier.account_id! },
      balance: balance(), pots: p, ledger_matches_bank: sum(Object.values(p)) === balance(),
      available: S.shifts.filter((s) => s.status === "available").map(shiftView),
      owed: S.shifts.filter((s) => s.status === "no_advance" && s.owed_to_platform > 0 && s.work_date >= addDays(S.today, -6))
        .map((s) => ({ shift_id: s.shift_id, work_date: s.work_date, earnings: s.earnings, customer_cash_held: s.customer_cash_held, owed_to_platform: s.owed_to_platform })),
      recent_payouts: S.payouts.slice(-8).reverse().map((x) => ({ payout_id: x.payout_id, shift_id: x.shift_id, paid_on: x.paid_on, amount: x.amount,
        earnings: shiftsById.get(x.shift_id)?.earnings ?? x.amount, customer_cash_held: shiftsById.get(x.shift_id)?.customer_cash_held ?? 0, split: x.split })),
      weekly: weeks.map((w) => {
        const rows = S.payouts.filter((x) => weekStart(x.paid_on) === w);
        const f = (k: keyof Split) => sum(rows.map((r) => r.split[k]));
        return { week_start: w, tax: f("tax"), cnss: f("cnss"), guard: f("guard"), savings: f("savings"), spend: f("spend") + f("repayment"), total: sum(rows.map((r) => r.amount)) };
      }),
      quarter: { year: year(S.today), quarter: q, turnover: sum(S.shifts.filter((s) => s.work_date >= qs && s.work_date <= qe).map((s) => s.earnings)), ends_on: qe },
      declaration_ready: readyDeclaration(), guard: guardView(), savings_bps: S.courier.savings_bps,
      passport_ready: passport().weeks_observed >= R.advanceMinWeeks, loan: advanceView().loan,
    };
  }, 120),
  claim: (_cid: string, shiftId: string, token: string) => out((): Payout => {
    requireToken(token);
    requireConsent();
    const p = claim(shiftId);
    const s = S.shifts.find((x) => x.shift_id === shiftId)!;
    return { ...p, earnings: s.earnings, customer_cash_held: s.customer_cash_held, withholding: s.withholding };
  }, 700),
  payout: (_cid: string, id: number, token: string) => out((): Payout => {
    requireToken(token);
    const p = S.payouts.find((x) => x.payout_id === id) ?? fail("PAYOUT_NOT_FOUND", "No such payout", 404);
    const s = S.shifts.find((x) => x.shift_id === p.shift_id)!;
    return { ...p, earnings: s.earnings, customer_cash_held: s.customer_cash_held, withholding: s.withholding };
  }),
  declaration: (_cid: string, token: string) => out(() => {
    requireToken(token);
    const r = readyDeclaration();
    if (r) return { declaration: declView(getDecl(r.year, r.quarter)) };
    const paid = S.decls.filter((d) => d.status === "paid").sort((a, b) => b.year - a.year || b.quarter - a.quarter)[0];
    return { declaration: paid ? declView(paid) : null };
  }),
  confirmDeclaration: (_cid: string, y: number, q: number, token: string) => out(() => {
    requireToken(token);
    requireReady(y, q);
    const d = getDecl(y, q);
    if (d.status === "draft") { d.status = "confirmed"; d.confirmed_on = S.today; }
    return declView(d);
  }),
  payDeclaration: (_cid: string, y: number, q: number, token: string) => out(() => {
    requireToken(token);
    requireReady(y, q);
    const d = getDecl(y, q);
    if (d.status === "paid") return declView(d);
    if (d.status !== "confirmed") fail("NOT_CONFIRMED", "Confirm first");
    if (pots().tax < d.tax_due) fail("TAX_POT_SHORT", "The tax pot does not cover the amount due yet");
    S.ledger.push({ date: S.today, pot: "tax", amount: -d.tax_due, kind: "tax_payment" });
    S.bank.push({ date: S.today, amount: -d.tax_due, label: `Portail auto-entrepreneur — T${q} ${y}`, channel: "Carte CIH" });
    Object.assign(d, { status: "paid", paid_on: S.today, payment_id: next("CRD") });
    return declView(d);
  }, 800),
  guard: (_cid: string, token: string) => out(() => { requireToken(token); return guardView(); }),

  passport: (_cid: string, token: string) => out(() => { requireToken(token); return passport(); }),
  advance: (_cid: string, token: string) => out(() => { requireToken(token); return advanceView(); }),
  acceptAdvance: (_cid: string, token: string) => out(() => {
    requireToken(token);
    const p = passport();
    if (!p.eligible) fail("NOT_ELIGIBLE", "Not eligible yet");
    if (!S.loan) {
      const fee = Math.round((R.advanceLimit * R.advanceFee) / 10_000);
      S.loan = { loan_id: next("LOAN"), amount: R.advanceLimit, fee, outstanding: R.advanceLimit + fee, status: "active", accepted_on: S.today, repaid: [] };
    }
    return advanceView();
  }, 900),
  cihMobile: (_cid: string, token: string) => out((): CihMobile => {
    requireToken(token);
    return { balance: balance(), rib: S.courier.rib ?? "", today: S.today,
      transactions: S.bank.slice(-12).reverse().map((t) => ({ date: t.date, amount: t.amount, label: t.label, channel: t.channel })) };
  }),
  console: () => out((): ConsoleData => {
    const consented = S.courier.status === "consented";
    const p = consented ? passport() : null;
    const ew = consented && earlyWarning();
    return {
      today: S.today, youssef: p ? { score: p.score, band: p.band, contributions: p.contributions, avg_weekly: p.avg_weekly,
        months_active: p.months_active, paid_weeks: p.paid_weeks, weeks_observed: p.weeks_observed, early_warning: ew,
        loan_outstanding: S.loan?.outstanding ?? 0 } : null,
    };
  }, 120),
};
