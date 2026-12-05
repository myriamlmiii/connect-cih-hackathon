import "@fontsource-variable/rubik";
import "./globals.css";

import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Connect demo",
  description: "Connect: paid today, compliant automatically, bankable in 3 months. CIH Seamless Banking hackathon concept prototype.",
  icons: { icon: "./brand/connect-icon.png" },
};

export const viewport: Viewport = { themeColor: "#ece9e0", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ary" dir="rtl" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
