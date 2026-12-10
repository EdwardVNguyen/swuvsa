import { BASE_URL } from "./routes.ts";

/**
 * Serves the built site the way production does: dist/ as static assets plus the Worker
 * for /api/*. Shared by Playwright, the screenshot script and Lighthouse CI.
 */
export const SERVE_COMMAND = "npx wrangler dev --local --port 8787 --show-interactive-dev-session=false --log-level warn";

export async function waitForServer(url: string = BASE_URL, timeoutMs = 60_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      await fetch(url);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw new Error(`Server at ${url} did not start within ${timeoutMs} ms`);
}
