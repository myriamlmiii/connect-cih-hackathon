import { expect, test } from "@playwright/test";

test("juror mode: End shift → notification → tap → Get paid now → receipt (MAD 312)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./?mode=juror");
  await page.getByTestId("juror-end-shift").click();
  await expect(page.getByTestId("notification")).toBeVisible();
  await page.getByTestId("notification").click();
  await page.getByTestId("get-paid").click();
  await expect(page.getByTestId("receipt")).toBeVisible();
  await expect(page.getByTestId("juror")).toHaveAttribute("data-phase", "app");
});

test("story mode: keys move between beats and L switches the phone to English", async ({ page }) => {
  await page.goto("./story?beat=3");
  await expect(page.getByTestId("story")).toHaveAttribute("data-beat", "3");
  await page.waitForTimeout(1500);
  await page.keyboard.press("5");
  await expect(page.getByTestId("story")).toHaveAttribute("data-beat", "5");
  await expect(page.getByTestId("caption")).toHaveText("Sorted before he spends it.");
  await page.keyboard.press("l");
  await page.keyboard.press("6");
  await expect(page.getByTestId("story")).toHaveAttribute("data-beat", "6");
  await expect(page.getByTestId("phone")).toContainText("Already sorted", { timeout: 20_000 });
  await page.keyboard.press("l");
});
