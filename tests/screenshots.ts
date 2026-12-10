// Full-page screenshots of every built route at every SCREENSHOT_WIDTHS width, with
// animations finished (reduced motion). Where handoff/design/reference/<Page>-<width>.png
// exists, also writes a pixelmatch heatmap and reports the diff %. Information for the
// reviewer only: this script never fails on a visual difference.
//
// Usage: node tests/screenshots.ts   (needs `npm run build`; starts wrangler dev unless one runs)
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { PNG } from "pngjs";
import { BASE_URL, SCREENSHOT_WIDTHS, discoverRoutes, pageName } from "./routes.ts";
import { SERVE_COMMAND, waitForServer } from "./server.ts";
import { visualDiff } from "./visual-diff.ts";

const OUT_DIR = "test-results/screenshots";
const REFERENCE_DIR = "handoff/design/reference";

interface Row {
  route: string;
  width: number;
  screenshot: string;
  reference?: string;
  heatmap?: string;
  diffPercent?: number;
  sizeNote?: string;
}

async function serverIsUp(): Promise<boolean> {
  try {
    await fetch(BASE_URL);
    return true;
  } catch {
    return false;
  }
}

async function capture(): Promise<Row[]> {
  mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch();
  const rows: Row[] = [];
  try {
    for (const route of discoverRoutes()) {
      for (const width of SCREENSHOT_WIDTHS) {
        const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
        const page = await context.newPage();
        await page.goto(new URL(route, BASE_URL).href, { waitUntil: "networkidle" });
        await page.evaluate(() => document.fonts.ready);
        const name = `${pageName(route)}-${width}`;
        const screenshot = join(OUT_DIR, `${name}.png`);
        await page.screenshot({ path: screenshot, fullPage: true, animations: "disabled" });
        await context.close();

        const row: Row = { route, width, screenshot };
        const reference = join(REFERENCE_DIR, `${name}.png`);
        if (existsSync(reference)) {
          const actual = PNG.sync.read(readFileSync(screenshot));
          const expected = PNG.sync.read(readFileSync(reference));
          const diff = visualDiff(actual, expected);
          row.reference = reference;
          row.heatmap = join(OUT_DIR, `${name}-diff.png`);
          row.diffPercent = diff.diffPercent;
          if (!diff.sizeMatches) {
            row.sizeNote = `${actual.width}×${actual.height} vs reference ${expected.width}×${expected.height}`;
          }
          writeFileSync(row.heatmap, PNG.sync.write(diff.heatmap));
        }
        rows.push(row);
      }
    }
  } finally {
    await browser.close();
  }
  return rows;
}

function summary(rows: Row[]): string {
  const base = (path: string) => path.split("/").pop();
  const lines = [
    "## Screenshots",
    "",
    "Full-page captures with reduced motion. Files are in the `screenshots` artifact. The diff % is information for the reviewer, never a failure.",
    "",
    "| Route | Width | Screenshot | Reference | Diff | Heatmap |",
    "|---|---|---|---|---|---|",
    ...rows.map((row) =>
      [
        "",
        `\`${row.route}\``,
        `${row.width}`,
        `\`${base(row.screenshot)}\``,
        row.reference ? `\`${base(row.reference)}\`` : "none",
        row.diffPercent === undefined ? "–" : `${row.diffPercent.toFixed(2)}%${row.sizeNote ? ` (${row.sizeNote})` : ""}`,
        row.heatmap ? `\`${base(row.heatmap)}\`` : "–",
        "",
      ].join(" | ").trim(),
    ),
    "",
  ];
  return lines.join("\n");
}

const server = (await serverIsUp())
  ? undefined
  : spawn(SERVE_COMMAND, { shell: true, stdio: "inherit", env: { ...process.env, WRANGLER_SEND_METRICS: "false" }, detached: true });
try {
  await waitForServer();
  const markdown = summary(await capture());
  console.log(markdown);
  writeFileSync(join(OUT_DIR, "SUMMARY.md"), markdown);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
} finally {
  if (server?.pid) process.kill(-server.pid);
}
