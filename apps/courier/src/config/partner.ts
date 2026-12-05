/**
 * Partner platform branding. Switching platform is a change in this file only.
 * Logo: public/brand/glovo.svg (Glovo teal logo from Wikimedia Commons, File:Glovo_teal_logo.svg). If the file is missing the name renders as text.
 */
export const partner = {
  id: "glovo",
  name: "Glovo",
  courierId: "GLV-4521",
  logoCandidates: ["./brand/glovo.svg"] as string[],
  colors: { primary: "#FFC244", accent: "#00A082", ink: "#1D1D1B" },
  disclaimer: "Concept prototype — not affiliated with Glovo",
} as const;

export const bank = {
  name: "CIH Bank",
  logo: "./brand/cih-bank.png",
  mark: "./brand/cih-mark.png",
  appIcon: "./brand/cih-app-icon.png",
  lanaCash: "./brand/lana-cash.png",
  sofac: "./brand/sofac.png",
} as const;

export const connect = {
  name: "Connect",
  logo: "./brand/connect-logo.png",
  mark: "./brand/connect-mark.png",
  icon: "./brand/connect-icon.png",
} as const;

export const DEMO_COURIER = "youssef";
