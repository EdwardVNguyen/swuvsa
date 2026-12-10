import { defineConfig, devices } from "@playwright/test";
import { BASE_URL, TEST_WIDTHS } from "./tests/routes.ts";
import { SERVE_COMMAND } from "./tests/server.ts";

// Every spec under tests/ runs once per width. Requires a build in dist/ (`npm run build`).
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  outputDir: "test-results/playwright",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: { baseURL: BASE_URL, trace: "retain-on-failure" },
  projects: TEST_WIDTHS.map((width) => ({
    name: `${width}`,
    use: { ...devices["Desktop Chrome"], viewport: { width, height: 900 }, deviceScaleFactor: 1 },
  })),
  webServer: {
    command: SERVE_COMMAND,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    env: { WRANGLER_SEND_METRICS: "false" },
  },
});
