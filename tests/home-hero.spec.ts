// The homepage hero (#6, ADR-0002 point 2): the poster is the LCP element, the YouTube
// iframe replaces it after load and idle, and reduced motion or Save-Data keep the poster
// with a play button.
import { expect, test, type Page } from "@playwright/test";

/** SPEC §09 "Asset notes": the exact embed. */
const EMBED_SRC =
  "https://www.youtube-nocookie.com/embed/yRx52_8LGHI?autoplay=1&mute=1&loop=1&playlist=yRx52_8LGHI&playsinline=1&rel=0";
const POSTER_ALT =
  "Introduction to SWUVSA video: a performer on stage before a crowd, with the words Together we're the best";

const hero = (page: Page) => page.getByRole("region", { name: "Introduction to SWUVSA video" });
const poster = (page: Page) => hero(page).getByRole("img", { name: POSTER_ALT });
const playButton = (page: Page) => hero(page).getByRole("button", { name: "Play Introduction to SWUVSA" });
const iframe = (page: Page) => hero(page).locator("iframe");

test.beforeEach(async ({ page }) => {
  // Keep the tests offline: YouTube answers with an empty page.
  await page.route(/youtube-nocookie\.com/, (route) =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html><title>player</title>" }),
  );
});

/** Resolves once the page has loaded and the browser has been idle once after that. */
async function loadedAndIdle(page: Page): Promise<void> {
  await page.waitForLoadState("load");
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        "requestIdleCallback" in window ? requestIdleCallback(() => setTimeout(resolve, 200)) : setTimeout(resolve, 1000),
      ),
  );
}

test.describe("poster", () => {
  test("is a responsive, high-priority picture with the asset alt text", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" }); // keep the poster in place
    await page.goto("/");
    const img = poster(page);
    await expect(img).toHaveAttribute("fetchpriority", "high");
    await expect(img).toHaveAttribute("loading", "eager");
    await expect(img).toHaveAttribute("srcset", /\d+w/);
    await expect(img).toHaveAttribute("sizes", "100vw");
    expect(await hero(page).locator("picture source").count()).toBeGreaterThan(0);
  });

  test("is the page's LCP element", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.waitForLoadState("load");
    const lcp = await page.evaluate(
      () =>
        new Promise<string | undefined>((resolve) => {
          // The final LCP entry: the poster's may arrive after an earlier text candidate.
          let last: (PerformanceEntry & { element?: Element | null }) | undefined;
          new PerformanceObserver((list) => {
            last = list.getEntries().at(-1);
          }).observe({ type: "largest-contentful-paint", buffered: true });
          setTimeout(() => resolve(last?.element?.getAttribute("alt") ?? last?.element?.outerHTML.slice(0, 80)), 1000);
        }),
    );
    expect(lcp).toBe(POSTER_ALT);
  });
});

test.describe("size", () => {
  for (const [width, height] of [
    [390, 900],
    [1366, 900],
    [1366, 1200],
    [1920, 1400],
    [1920, 900],
    [2560, 1600],
    [844, 390],
  ] as const) {
    test(`is full-bleed and 16:9 capped at 80% of the window height at ${width} × ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      const box = (await hero(page).boundingBox())!;
      const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
      expect(box.x).toBe(0);
      expect(box.width).toBe(clientWidth);
      expect(box.height).toBeCloseTo(Math.min((clientWidth * 9) / 16, height * 0.8), 0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    });
  }
});

test.describe("normal path", () => {
  test("swaps the poster for the autoplaying iframe after load and idle, without layout shift", async ({ page }) => {
    // Shifts of the hero itself, and any shift once the iframe is in (the header and
    // footer's own font swaps before that are not the hero's).
    await page.addInitScript(() => {
      const w = window as unknown as { heroShifts: number[]; swappedAt?: number };
      w.heroShifts = [];
      new MutationObserver(() => {
        if (w.swappedAt === undefined && document.querySelector("[data-hero] iframe")) w.swappedAt = performance.now();
      }).observe(document, { childList: true, subtree: true });
      new PerformanceObserver((list) => {
        const hero = document.querySelector("[data-hero]");
        for (const entry of list.getEntries() as (PerformanceEntry & { value: number; sources: { node?: Node }[] })[]) {
          const inHero = entry.sources.some(({ node }) => node && hero?.contains(node));
          if (inHero || (w.swappedAt !== undefined && entry.startTime >= w.swappedAt)) w.heroShifts.push(entry.value);
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto("/");
    const before = await hero(page).boundingBox();

    await expect(iframe(page)).toHaveCount(1);
    const frame = iframe(page);
    await expect(frame).toHaveAttribute("src", EMBED_SRC);
    await expect(frame).toHaveAttribute("title", "Introduction to SWUVSA");
    await expect(frame).toHaveAttribute("allow", "autoplay; encrypted-media; picture-in-picture");
    await expect(frame).toHaveAttribute("allowfullscreen", "");
    await expect(poster(page)).toHaveCount(0);
    await expect(playButton(page)).toBeHidden();

    expect(await hero(page).boundingBox()).toEqual(before);
    expect(await frame.boundingBox()).toEqual(before);
    expect(await page.evaluate(() => (window as unknown as { heroShifts: number[] }).heroShifts)).toEqual([]);
  });

  test("waits for the page to load before adding the iframe", async ({ page }) => {
    let added = false;
    page.on("request", (request) => {
      if (request.url().includes("youtube-nocookie.com")) added = true;
    });
    // Hold the poster back so `load` cannot fire.
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\/_astro\/hero-poster/, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    expect(added).toBe(false);
    await expect(iframe(page)).toHaveCount(0);
    release();
    await expect(iframe(page)).toHaveCount(1);
  });
});

for (const [name, setup] of [
  ["reduced motion", (page: Page) => page.emulateMedia({ reducedMotion: "reduce" })],
  [
    "Save-Data",
    (page: Page) =>
      page.addInitScript(() =>
        Object.defineProperty(Navigator.prototype, "connection", { configurable: true, get: () => ({ saveData: true }) }),
      ),
  ],
] as const) {
  test.describe(name, () => {
    test("keeps the poster with a play button that loads the autoplaying iframe on press", async ({ page }) => {
      await setup(page);
      await page.goto("/");
      await loadedAndIdle(page);
      await expect(iframe(page)).toHaveCount(0);
      await expect(poster(page)).toBeVisible();
      await expect(playButton(page)).toBeVisible();
      const before = await hero(page).boundingBox();

      await playButton(page).click();
      await expect(iframe(page)).toHaveAttribute("src", EMBED_SRC);
      await expect(iframe(page)).toBeFocused();
      await expect(playButton(page)).toHaveCount(0);
      expect(await hero(page).boundingBox()).toEqual(before);
    });
  });
}
