"use client";
/** The unlock token lives in memory only: a reload locks Khlass again (balances stay private). */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

type SessionCtx = { token: string | null; setToken: (t: string | null) => void; lock: () => void };
const Ctx = createContext<SessionCtx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [token, setTokenState] = useState<string | null>(null);
  const setToken = useCallback((t: string | null) => setTokenState(t), []);
  const lock = useCallback(() => setTokenState(null), []);
  const value = useMemo(() => ({ token, setToken, lock }), [token, setToken, lock]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSession outside SessionProvider");
  return v;
}
