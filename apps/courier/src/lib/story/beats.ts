/** The 10 beats of Story Mode. One idea per beat; captions live in i18n (stage.captions.bN). */
export type NodeKey = "glovo" | "connect" | "cih" | "lana";
export const NODE_ORDER: NodeKey[] = ["glovo", "connect", "cih", "lana"];

export type Beat = {
  /** Deterministic engine state the beat starts from (SCENES in engine.ts). null = no engine needed. */
  scene: string | null;
  /** live = phone shows the app; black = dark phone (cold open); hidden = phone slides away. */
  phone: "live" | "black" | "hidden";
  ribbon: "off" | "on" | "dim";
  clock: boolean;
  /** Phase 2: choreography not built yet, the beat only shows its caption and a scene. */
  phase2?: boolean;
};

export const BEATS: Beat[] = [
  { scene: null, phone: "black", ribbon: "off", clock: false },
  { scene: null, phone: "hidden", ribbon: "off", clock: false },
  { scene: "home", phone: "live", ribbon: "on", clock: true },
  { scene: "payday", phone: "live", ribbon: "on", clock: true },
  { scene: "receipt", phone: "live", ribbon: "dim", clock: true },
  { scene: "cash-day", phone: "live", ribbon: "on", clock: false },
  { scene: "declaration", phone: "live", ribbon: "off", clock: false, phase2: true },
  { scene: "passport", phone: "live", ribbon: "off", clock: false, phase2: true },
  { scene: null, phone: "hidden", ribbon: "off", clock: false, phase2: true },
  { scene: "cih-mobile", phone: "live", ribbon: "off", clock: false, phase2: true },
];
