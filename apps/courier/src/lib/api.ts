/** Typed client for the Khlass API. All money values are integer centimes. */

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

import { ApiError } from "./errors";

export { ApiError };

async function call<T>(path: string, init: RequestInit & { token?: string | null } = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (init.token) headers["X-Khlass-Session"] = init.token;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers, cache: "no-store" });
  } catch {
    throw new ApiError("OFFLINE", "The Khlass server is not reachable", 0);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = typeof body?.detail === "string" ? body.detail : undefined;
    throw new ApiError(body?.code ?? "HTTP_ERROR", body?.message ?? detail ?? res.statusText, res.status);
  }
  return body as T;
}

const post = <T>(path: string, data?: unknown, token?: string | null) =>
  call<T>(path, { method: "POST", body: data === undefined ? undefined : JSON.stringify(data), token });

// ---------------------------------------------------------------- types

export type PotKey = "tax" | "cnss" | "guard" | "savings" | "spend";
export type Split = { tax: number; cnss: number; repayment: number; guard: number; savings: number; spend: number };

export type DemoState = { today: string; courier_id: string; platform_courier_id: string; status: string; split_configured: boolean };
export type Profile = {
  id: string; first_name: string; last_name: string; status: string; split_configured: boolean;
  rib: string | null; platform_courier_id: string; today: string;
};
export type GlovoToday = {
  date: string; orders: number; earnings: number; customer_cash_held: number; week_earnings: number; shift_done: boolean;
};
export type KhlassStatus = { enrolled: boolean; last_payout_sent_on: string | null };
export type SplitSettings = {
  tax_rate_bps: number; activity: string; cnss_mode: string; cnss_rate_bps: number | null; cnss_fixed_monthly: number | null;
  cnss_provisional: boolean; savings_bps: number; savings_min_bps: number; savings_max_bps: number; split_configured: boolean;
};
export type AvailableShift = {
  shift_id: string; work_date: string; orders: number; earnings: number; customer_cash_held: number; withholding: number; advance: number;
};
export type OwedShift = { shift_id: string; work_date: string; earnings: number; customer_cash_held: number; owed_to_platform: number };
export type RecentPayout = {
  payout_id: number; shift_id: string; paid_on: string; amount: number; earnings: number; customer_cash_held: number; split: Split;
};
export type Week = { week_start: string; tax: number; cnss: number; guard: number; savings: number; spend: number; total: number };
export type Guard = {
  status: "learning" | "safe" | "will_cross" | "crossed"; year: number; client: string; ytd_turnover: number; threshold: number;
  days_observed: number; min_days: number; projected_annual: number | null; crossing_date: string | null; projected_excess: number;
  reserve_target: number; reserved: number; reserve_balance: number; withholding_rate_bps: number; tax_rate_bps: number; progress_bps: number;
};
export type Wallet = {
  today: string;
  courier: { first_name: string; rib: string; account_id: string };
  balance: number;
  pots: Record<PotKey, number>;
  ledger_matches_bank: boolean;
  available: AvailableShift[];
  owed: OwedShift[];
  recent_payouts: RecentPayout[];
  weekly: Week[];
  quarter: { year: number; quarter: number; turnover: number; ends_on: string };
  declaration_ready: { year: number; quarter: number; status: string; tax_due: number; already_saved: boolean } | null;
  guard: Guard;
  savings_bps: number;
  passport_ready?: boolean;
  loan?: Advance["loan"];
};
export type Contribution = { key: string; points: number; value: string };
export type Passport = {
  score: number; band: "A" | "B" | "C" | "D"; weeks_observed: number; paid_weeks: number; avg_weekly: number; months_active: number;
  contributions: Contribution[]; sources: { platform: number; qr_tips: number; logged_cash: number };
  eligible: boolean; offer_amount: number; min_weeks: number;
};
export type Advance = {
  eligible: boolean; amount: number; fee: number; total: number; repayment_bps: number; purpose: string; garage: string;
  examples: { payout: number; repayment: number }[];
  loan: { loan_id: string; status: string; outstanding: number; repaid_total: number; last_repayments: number[]; accepted_on: string | null } | null;
};
export type CihMobile = { balance: number; rib: string; today: string; transactions: { date: string; amount: number; label: string; channel: string }[] };
export type ConsoleData = {
  today: string;
  youssef: {
    score: number; band: string; contributions: Contribution[]; avg_weekly: number; months_active: number; paid_weeks: number;
    weeks_observed: number; early_warning: boolean; loan_outstanding: number;
  } | null;
};
export type Payout = {
  payout_id: number; shift_id: string; paid_on: string; amount: number; transfer_id: string;
  earnings: number; customer_cash_held: number; withholding: number; split: Split;
};
export type Declaration = {
  year: number; quarter: number; period_start: string; period_end: string; status: "draft" | "confirmed" | "paid";
  turnover: number; taxable_turnover: number; withheld_turnover: number; tax_rate_bps: number; tax_due: number; deadline: string;
  shifts: number; tax_pot: number; already_saved: boolean; confirmed_on: string | null; paid_on: string | null;
  payment_id: string | null; portal: string;
};

// ---------------------------------------------------------------- endpoints

const http = {
  demoState: () => call<DemoState>("/demo/state"),
  reset: () => post<DemoState>("/demo/reset"),
  presenter: (action: "next-shift" | "shift-with-cash" | "quarter-end") =>
    post<{ action: string; result: unknown; state: DemoState }>(`/presenter/${action}`),

  glovoToday: (pid: string) => call<GlovoToday>(`/sim/glovo/couriers/${pid}/today`),
  khlassStatus: (pid: string) => call<KhlassStatus>(`/platform/couriers/${pid}/khlass-status`),

  profile: (cid: string) => call<Profile>(`/couriers/${cid}/profile`),
  identity: (cid: string) => post(`/couriers/${cid}/onboarding/identity`, { cnie_captured: true, selfie_captured: true }),
  otp: (cid: string, code: string) => post<{ account_id: string; rib: string }>(`/couriers/${cid}/onboarding/otp`, { code }),
  consent: (cid: string) => post(`/couriers/${cid}/onboarding/consent`, { accepted: true }),
  split: (cid: string) => call<SplitSettings>(`/couriers/${cid}/split`),
  saveSplit: (cid: string, savings_bps: number) =>
    call<SplitSettings>(`/couriers/${cid}/split`, { method: "PUT", body: JSON.stringify({ savings_bps }) }),
  unlock: (cid: string, method: "pin" | "biometric", pin?: string) =>
    post<{ token: string }>(`/couriers/${cid}/unlock`, { method, pin }),

  wallet: (cid: string, token: string) => call<Wallet>(`/couriers/${cid}/wallet`, { token }),
  claim: (cid: string, shift_id: string, token: string) => post<Payout>(`/couriers/${cid}/payouts`, { shift_id }, token),
  payout: (cid: string, id: number, token: string) => call<Payout>(`/couriers/${cid}/payouts/${id}`, { token }),
  declaration: (cid: string, token: string) => call<{ declaration: Declaration | null }>(`/couriers/${cid}/declaration`, { token }),
  confirmDeclaration: (cid: string, y: number, q: number, token: string) =>
    post<Declaration>(`/couriers/${cid}/declarations/${y}/${q}/confirm`, undefined, token),
  payDeclaration: (cid: string, y: number, q: number, token: string) =>
    post<Declaration>(`/couriers/${cid}/declarations/${y}/${q}/pay`, undefined, token),
  guard: (cid: string, token: string) => call<Guard>(`/couriers/${cid}/guard`, { token }),
};

/**
 * Backend selection. Default: the in-browser demo engine (static page, no server, used for the pitch video).
 * Set NEXT_PUBLIC_BACKEND=api to talk to the FastAPI backend in services/api (the hackathon build).
 */
import { engine } from "./engine";

export const USE_HTTP = process.env.NEXT_PUBLIC_BACKEND === "api";
export const api = (USE_HTTP ? { ...engine, ...http } : engine) as typeof engine;
