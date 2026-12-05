"use client";
/** ?mode=juror turns any page into the phone-only juror view; otherwise the page renders as usual. */
import { useEffect, useState, type ReactNode } from "react";

import { JurorMode } from "./juror-mode";

export function ModeSwitch({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<string | null | undefined>(undefined);
  useEffect(() => setMode(new URLSearchParams(window.location.search).get("mode")), []);
  if (mode === undefined) return null;
  return mode === "juror" ? <JurorMode /> : <>{children}</>;
}
