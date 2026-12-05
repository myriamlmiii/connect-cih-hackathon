/** Pot metadata shared by every visual of the split (bar, legend, cards, chart). Fixed order, never cycled. */
export type SplitKey = "tax" | "cnss" | "guard" | "repayment" | "savings" | "spend";

export const POT_ORDER: SplitKey[] = ["tax", "cnss", "guard", "repayment", "savings", "spend"];

export const POT_STYLE: Record<SplitKey, { bg: string; dot: string; hatch?: boolean }> = {
  tax: { bg: "bg-pot-tax", dot: "bg-pot-tax" },
  cnss: { bg: "bg-pot-cnss", dot: "bg-pot-cnss" },
  guard: { bg: "bg-pot-tax", dot: "bg-pot-tax", hatch: true },
  repayment: { bg: "bg-ink-soft", dot: "bg-ink-soft" },
  savings: { bg: "bg-pot-savings", dot: "bg-pot-savings" },
  spend: { bg: "bg-pot-spend", dot: "bg-pot-spend" },
};
