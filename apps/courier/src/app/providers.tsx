"use client";
import type { ReactNode } from "react";

import { I18nProvider } from "@/lib/i18n";
import { NavProvider } from "@/lib/nav";
import { SessionProvider } from "@/lib/session";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <SessionProvider>
        <NavProvider>{children}</NavProvider>
      </SessionProvider>
    </I18nProvider>
  );
}
