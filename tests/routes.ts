import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

export const DIST_DIR = "dist";

/** Base URL of `wrangler dev` serving dist/ plus the Worker, as in production. */
export const BASE_URL = "http://localhost:8787";

/** Widths every route is checked at by Playwright (axe and every spec in tests/). */
export const TEST_WIDTHS = [390, 1366] as const;

/** Widths every route is screenshotted at. */
export const SCREENSHOT_WIDTHS = [390, 1366, 1920] as const;

/**
 * Route → page name of its design file and reference screenshots
 * (`handoff/design/reference/<Page>-<width>.png`). The one place this mapping lives.
 */
export const PAGE_NAMES: Readonly<Record<string, string>> = {
  "/": "Homepage",
  "/partner-schools": "PartnerSchools",
  "/events": "Events",
  "/executive-board": "ExecutiveBoard",
  "/cpp": "CPP",
  "/contact": "Contact",
};

/** Page name for a route; routes without a design (such as /404) get one from their path. */
export function pageName(route: string): string {
  return PAGE_NAMES[route] ?? route.replace(/^\//, "").replace(/\//g, "-");
}

/** Maps a built HTML file (relative to dist/, `/`-separated) to the route that serves it. */
export function routeForFile(file: string): string {
  const route = file.replace(/(^|\/)index\.html$/, "").replace(/\.html$/, "");
  return `/${route}`.replace(/\/$/, "") || "/";
}

/** Every route built into dist/, so new pages are covered without editing any test. */
export function discoverRoutes(distDir: string = DIST_DIR): string[] {
  const files = readdirSync(distDir, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".html"))
    .map((file) => relative(distDir, join(distDir, file)).split(sep).join("/"));
  if (files.length === 0) throw new Error(`No HTML files in ${distDir}/. Run \`npm run build\` first.`);
  return [...new Set(files.map(routeForFile))].sort();
}
