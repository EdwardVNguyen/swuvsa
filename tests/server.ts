import { BASE_URL } from "./routes.ts";

/**
 * Serves the built site the way production does: dist/ as static assets plus the Worker
 * for /api/*. Shared by Playwright, the screenshot script and Lighthouse CI.
 */
export const SERVE_COMMAND = "npx wrangler dev --local --port 8787 --show-interactive-dev-session=false --log-level warn";

/** Environment for SERVE_COMMAND: no telemetry, no banner. */
export const SERVE_ENV = { WRANGLER_SEND_METRICS: "false", WRANGLER_HIDE_BANNER: "true" };

export async function isServerUp(): Promise<boolean> {
  try {
    await fetch(BASE_URL);
    return true;
  } catch {
    return false;
  }
}

export async function waitForServer(): Promise<void> {
  const timeoutMs = 60_000;
  const deadline = Date.now() + timeoutMs;
  while (!(await isServerUp())) {
    if (Date.now() > deadline) throw new Error(`Server at ${BASE_URL} did not start within ${timeoutMs} ms`);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}
