// Lighthouse CI on every built route (`npm run lhci`, after `npm run build`).
// Lighthouse's default config is the mobile preset (Moto G Power emulation, slow 4G throttling).
import { chromium } from "@playwright/test";
import { BASE_URL, discoverRoutes } from "./tests/routes.ts";
import { SERVE_COMMAND } from "./tests/server.ts";

export default {
  ci: {
    collect: {
      url: discoverRoutes().map((route) => new URL(route, BASE_URL).href),
      startServerCommand: SERVE_COMMAND,
      startServerReadyPattern: "Ready on|localhost:8787",
      numberOfRuns: 3,
      // The same Chromium Playwright uses, locally and in CI.
      chromePath: chromium.executablePath(),
      settings: { chromeFlags: "--headless=new --no-sandbox" },
    },
    assert: {
      // Judge each route by its median run, not its best one.
      aggregationMethod: "median",
      assertions: {
        "categories:performance": ["error", { minScore: 0.95 }],
        "categories:accessibility": ["error", { minScore: 1 }],
        "categories:seo": ["error", { minScore: 1 }],
        "categories:best-practices": ["error", { minScore: 0.95 }],
        // CLS < 0.05.
        "cumulative-layout-shift": ["error", { maxNumericValue: 0.0499 }],
        // Script transfer < 30 KB per page.
        "resource-summary:script:size": ["error", { maxNumericValue: 30 * 1024 - 1 }],
      },
    },
    upload: { target: "filesystem", outputDir: "test-results/lighthouse" },
  },
};
