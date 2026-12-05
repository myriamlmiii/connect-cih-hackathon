"use client";
/**
 * In-page router for the static demo. The page is hosted as a single file, so screens switch in memory
 * (no URL paths). The current screen is remembered for a reload.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type AnchorHTMLAttributes, type ReactNode } from "react";

type Nav = { path: string; push: (p: string) => void; replace: (p: string) => void; back: () => void };
const Ctx = createContext<Nav | null>(null);
const KEY = "khlass.demo.path";

export function NavProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<string[]>(["/"]);
  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(KEY);
      if (saved) setStack([saved]);
    } catch { /* ignore */ }
  }, []);
  const path = stack[stack.length - 1];
  useEffect(() => {
    try { window.sessionStorage.setItem(KEY, path); } catch { /* ignore */ }
  }, [path]);
  const push = useCallback((p: string) => setStack((s) => [...s, p]), []);
  const replace = useCallback((p: string) => setStack((s) => [...s.slice(0, -1), p]), []);
  const back = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : ["/"])), []);
  const value = useMemo(() => ({ path, push, replace, back }), [path, push, replace, back]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNav(): Nav {
  const v = useContext(Ctx);
  if (!v) throw new Error("useNav outside NavProvider");
  return v;
}

/** Drop-in for next/navigation's useRouter in this demo. */
export function useRouter() {
  const { push, replace, back } = useNav();
  return { push, replace, back };
}

export function usePathInfo() {
  const { path } = useNav();
  const [pathname, qs] = path.split("?");
  const query = new URLSearchParams(qs ?? "");
  return { pathname, query };
}

export function Link({ href, children, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const { push } = useNav();
  return (
    <a
      href={`#${href.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home"}`}
      onClick={(e) => {
        onClick?.(e);
        e.preventDefault();
        push(href);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}
