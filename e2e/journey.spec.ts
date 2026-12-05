import { expect, test, type Page } from "@playwright/test";

/** Screens 1–7 of the demo, in order, exactly as presented. Amounts are checked via data-value (centimes). */
const value = async (page: Page, testId: string) => Number(await page.getByTestId(testId).first().getAttribute("data-value"));

test.beforeEach(async ({ page }) => {
  // the static demo keeps its state in the browser: start each test from the scripted Monday
  await page.addInitScript(() => {
    try {
      if (!sessionStorage.getItem("e2e.started")) {
        localStorage.clear();
        sessionStorage.clear();
        sessionStorage.setItem("e2e.started", "1");
      }
      localStorage.setItem("khlass.locale", "ary");
    } catch { /* ignore */ }
  });
});

test("core journey: Glovo home → onboarding → split → paid tonight → pots → declaration → 80k Guard", async ({ page }) => {
  // 1. Glovo home with the Connect banner and the disclaimer
  await page.goto("./");
  await expect(page.getByTestId("disclaimer")).toHaveText("Concept prototype — not affiliated with Glovo");
  expect(await value(page, "glovo-earnings")).toBe(31200);
  await page.getByTestId("banner-cta").click();

  // 2. Onboarding: CNIE, selfie, contract, OTP (signs it), consent, card ready
  await page.getByTestId("welcome-cta").click();
  await page.getByTestId("capture-id").click();
  await page.getByTestId("next").click();
  await page.getByTestId("capture-selfie").click();
  await page.getByTestId("next").click();
  await page.getByTestId("contract-accept").click();
  await page.getByTestId("otp-autofill").click();
  await page.getByTestId("consent-accept").click();
  await expect(page.getByTestId("account-ready")).toBeVisible();
  await expect(page.getByTestId("connect-card")).toBeVisible();
  await expect(page.getByTestId("rib")).toContainText("230");
  await page.getByTestId("next").click();

  // 3. Split: tax + CNSS automatic, savings 10% by default
  await expect(page.getByTestId("savings-pct")).toContainText("10");
  await expect(page.getByTestId("split-row-tax")).toContainText("3,12");
  await page.getByTestId("save-split").click();

  // privacy: balances locked until biometric/PIN
  await expect(page.getByTestId("lock-screen")).toBeVisible();
  await page.getByTestId("unlock-biometric").click();

  // 4a. End of shift: 312 earned, 0 cash → 312 available, get paid now
  await expect(page.getByTestId("shift-card")).toBeVisible();
  expect(await page.getByTestId("advance").textContent()).toContain("312,00");
  await page.getByTestId("get-paid").click();
  await expect(page.getByTestId("receipt")).toBeVisible();
  expect(await value(page, "receipt-amount")).toBe(31200);
  await page.getByTestId("back-to-wallet").click();
  await expect.poll(() => value(page, "balance")).toBe(31200);

  // 4b. Day 2: holding 200 of customer cash → 112 advanced, with the explanation
  await page.getByTestId("presenter-shift-with-cash").click();
  await expect(page.getByTestId("cash-explainer")).toBeVisible();
  expect(await page.getByTestId("advance").textContent()).toContain("112,00");
  await page.getByTestId("get-paid").click();
  await expect(page.getByTestId("receipt")).toBeVisible();
  expect(await value(page, "receipt-amount")).toBe(11200);
  await page.getByTestId("back-to-wallet").click();

  // 5. Pots dashboard: four pots, weekly chart, balance = 424
  await expect.poll(() => value(page, "balance")).toBe(42400);
  for (const pot of ["tax", "cnss", "savings", "spend"]) await expect(page.getByTestId(`pot-${pot}`)).toBeVisible();
  await expect(page.getByRole("img", { name: /المبالغ اللي وصلاتك كل سيمانة/ })).toBeVisible();

  // 6. Quarter end: declaration ready, 21,000 turnover, 210 tax already saved, confirm, pay on portal
  await page.getByTestId("presenter-quarter-end").click();
  await page.getByTestId("declaration-ready").click();
  await expect(page.getByTestId("tax-due")).toContainText("210,00");
  await expect(page.getByTestId("turnover")).toContainText("21");
  await expect(page.getByTestId("already-saved")).toContainText("ديجا محطوطة على جنب");
  await page.getByTestId("confirm-declaration").click();
  await page.getByTestId("open-portal").click();
  await page.getByTestId("pay-declaration").click();
  await expect(page.getByTestId("declaration-paid")).toBeVisible();

  // 7. 80k Guard: projected crossing date and the reserve set aside
  await page.getByText("رجع لـ Connect").click();
  await page.getByTestId("guard-teaser").click();
  await expect(page.getByTestId("crossing-date")).toHaveText("1 دجنبر 2027");
  await expect(page.getByTestId("guard-reserve")).toBeVisible();

  // 8–9. Three months later: income passport, then the Sofac advance repaid from the next payout
  await page.getByTestId("presenter-three-months").click();
  await expect(page.getByTestId("passport")).toBeVisible();
  await page.getByTestId("see-offer").click();
  await expect(page.getByTestId("advance-amount")).toContainText("3.000,00");
  await page.getByTestId("accept-advance").click();
  await expect(page.getByTestId("advance-active")).toBeVisible();

  // 10–11. CIH risk console with Youssef live, then the same balance in CIH Mobile
  await page.getByTestId("presenter-console").click();
  await expect(page.getByTestId("console-youssef")).toBeVisible();
  await expect(page.getByTestId("early-warning")).toBeVisible();
  await page.getByTestId("presenter-console").click();
  await page.getByTestId("presenter-cih").click();
  await expect(page.getByTestId("cih-mobile")).toBeVisible();
});

test("Arabic switches the app to right-to-left", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("khlass.locale", "ar"));
  await page.goto("./");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByTestId("khlass-banner")).toContainText("خلاص");
});
