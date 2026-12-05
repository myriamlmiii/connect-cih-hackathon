import { defineConfig } from "@playwright/test";

/**
 * E2E of the pitch demo (static single-page build, no server needed).
 * Default: builds nothing, serves apps/courier/out on :4173. Set BASE_URL to test another host.
 * Uses Playwright's Chromium (`npx playwright install chromium`), or any Chrome via CHROME_PATH.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  expect: { timeout: 10_000 },
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:4173/",
    viewport: { width: 1280, height: 920 },
    trace: "retain-on-failure",
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  webServer: process.env.BASE_URL ? undefined : {
    command: "npx --yes serve -l 4173 apps/courier/out",
    url: "http://localhost:4173/",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
