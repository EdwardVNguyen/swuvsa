// The homepage statement and stats (#7, SPEC §07 Motion): typing trigger, stats reveal,
// the reduced-motion final state, and no overlaps at a 24 px default font or 200% zoom.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const STATEMENT = "SOUTH WEST IS THE BEST.";

/** Pushes the statement below the fold, as the hero video does, so the triggers can be tested. */
async function pushStatementDown(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('main::before { content: ""; display: block; height: 3000px; }');
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  });
}

/** Scrolls so that the top of `selector` sits `fraction` of the way down the viewport. */
async function scrollTopTo(page: Page, selector: string, fraction: number): Promise<void> {
  await page.evaluate(
    ([selector, fraction]) => {
      const top = document.querySelector(selector)!.getBoundingClientRect().top + window.scrollY;
      window.scrollTo(0, top - fraction * window.innerHeight);
    },
    [selector, fraction] as const,
  );
}

const typedCount = (page: Page) => page.locator(".heading .char.is-typed").count();

test.describe("statement heading", () => {
  test("is the page's only h1, in full from the start, with the typed copy hidden from assistive tech", async ({ page }) => {
    await pushStatementDown(page);
    await page.goto("/");
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toHaveCount(1);
    await expect(heading).toHaveAccessibleName(STATEMENT);
    expect(await typedCount(page)).toBe(0);
    const typed = page.locator(".heading .word");
    await expect(typed).toHaveCount(5);
    for (const word of await typed.all()) {
      expect(await word.evaluate((el) => el.closest("[aria-hidden='true']") !== null)).toBe(true);
    }
  });

  test("starts typing once about a quarter of the section is in view, then types it all in 2.5 s", async ({ page }) => {
    await pushStatementDown(page);
    await page.goto("/");
    await expect(page.locator(".heading .caret").first()).toHaveClass(/is-current/);

    // 15% of the viewport showing the section: not yet.
    await scrollTopTo(page, ".statement", 0.85);
    await page.waitForTimeout(400);
    expect(await typedCount(page)).toBe(0);

    await scrollTopTo(page, ".statement", 0.5);
    await expect.poll(() => typedCount(page)).toBeGreaterThan(0);
    const midway = await typedCount(page);
    expect(midway).toBeLessThan(19);

    // It runs on its own wherever the reader scrolls.
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(() => typedCount(page), { timeout: 4000 }).toBe(19);
    await expect(page.locator(".heading .caret.is-current")).toHaveCount(1);
    const end = page.locator(".heading .caret-end");
    await expect(end).toHaveClass(/is-current/);
    expect(await end.evaluate((el) => getComputedStyle(el).animationName)).toBe("blink");
  });
});

test.describe("stats", () => {
  test("are a description list read as value and label together", async ({ page }) => {
    await page.goto("/");
    const groups = page.locator("dl.stats > div");
    await expect(groups).toHaveCount(3);
    const read = await groups.evaluateAll((divs) =>
      divs.map((div) => {
        const value = div.querySelector("dt .visually-hidden")!.textContent!.trim();
        const label = div.querySelector("dd .visually-hidden")!.textContent!.trim();
        return `${value} ${label}`;
      }),
    );
    expect(read).toEqual(["4 STATES", "6 PARTNER SCHOOLS", "1 REGION"]);
  });

  test("reveal when their top reaches 80% down the viewport, counting up without moving the labels", async ({ page }) => {
    await pushStatementDown(page);
    await page.goto("/");
    const stats = page.locator(".stat");
    const opacities = () => stats.evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));
    const labelLefts = () => page.locator(".stat-label").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().left));

    await scrollTopTo(page, ".stats", 0.85);
    await page.waitForTimeout(400);
    expect(await opacities()).toEqual([0, 0, 0]);
    const before = await labelLefts();

    await scrollTopTo(page, ".stats", 0.75);
    await expect(page.locator("[data-statement]")).toHaveAttribute("data-revealed", "", { timeout: 4000 });
    expect(await opacities()).toEqual([1, 1, 1]);
    expect(await page.locator(".stat .lit[data-count]").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.text))).toEqual(["4", "6", "1"]);
    // Transforms are gone at the end, so the labels sit where they were reserved.
    expect(await labelLefts()).toEqual(before);
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("shows the final state at once: full statement, steady caret, stats lit, ball at rest", async ({ page }) => {
    await page.goto("/");
    const charOpacities = await page.locator(".heading .char").evaluateAll((els) => els.map((el) => getComputedStyle(el).opacity));
    expect(charOpacities).toHaveLength(19);
    expect(new Set(charOpacities)).toEqual(new Set(["1"]));

    const end = page.locator(".heading .caret-end");
    expect(await end.evaluate((el) => [getComputedStyle(el).opacity, getComputedStyle(el).animationName])).toEqual(["1", "none"]);

    const stats = await page.locator(".stat").evaluateAll((els) => els.map((el) => getComputedStyle(el).opacity));
    expect(stats).toEqual(["1", "1", "1"]);
    expect(await page.locator(".stat .lit[data-count]").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.text))).toEqual(["4", "6", "1"]);

    const ball = page.locator(".ball");
    const restY = await ball.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    await page.evaluate(() => window.scrollBy(0, 600));
    await page.waitForTimeout(200);
    expect(await ball.evaluate((el) => el.getBoundingClientRect().top + window.scrollY)).toBe(restY);
    expect(await ball.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  });
});

for (const [name, setup] of [
  [
    "a 24 px default font",
    async (page: Page) => {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Page.setFontSizes", { fontSizes: { standard: 24 } });
    },
  ],
  [
    "200% zoom",
    async (page: Page) => {
      const { width, height } = page.viewportSize()!;
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width: Math.round(width / 2),
        height: Math.round(height / 2),
        deviceScaleFactor: 2,
        mobile: false,
      });
    },
  ],
] as const) {
  test.describe(`at ${name}`, () => {
    test.use({ reducedMotion: "reduce" });

    test("nothing in the statement overlaps or runs off the page", async ({ page }) => {
      await setup(page);
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);
      const problems = await page.evaluate(findOverlaps);
      expect(problems).toEqual([]);
    });
  });
}

test("at a 24 px default font the moving ball never touches the text", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Page.setFontSizes", { fontSizes: { standard: 24 } });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const height = await page.evaluate(() => document.querySelector(".statement")!.getBoundingClientRect().height);
  const problems: string[] = [];
  for (let y = 0; y <= height; y += 40) {
    await page.evaluate((y) => window.scrollTo(0, y), y);
    await page.waitForTimeout(50);
    const hits = await page.evaluate(() => {
      const ball = document.querySelector<HTMLElement>(".ball")!;
      if (Number(getComputedStyle(ball).opacity) === 0) return [];
      const b = ball.getBoundingClientRect();
      return [...document.querySelectorAll(".heading .word, .legal p, .mountain img, .stat-label .lit")]
        .filter((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const t = el.matches("img, .lit") ? el.getBoundingClientRect() : range.getBoundingClientRect();
          const r = el.getBoundingClientRect();
          return b.left < t.right && t.left < b.right && b.top < r.bottom && r.top < b.bottom;
        })
        .map((el) => el.textContent || (el as HTMLElement).dataset.text || el.tagName);
    });
    problems.push(...hits.map((hit) => `at scroll ${y}: ball over ${hit}`));
  }
  expect(problems).toEqual([]);
});

/** Runs in the page: lists every pair of statement parts whose drawn areas overlap. */
function findOverlaps(): string[] {
  type Box = { name: string; left: number; right: number; top: number; bottom: number };
  const box = (name: string, r: DOMRect): Box => ({ name, left: r.left, right: r.right, top: r.top, bottom: r.bottom });
  // The width of the text itself (not of the block holding it), the height of its lines.
  const text = (el: Element, name: string) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const glyphs = range.getBoundingClientRect();
    const lines = el.getBoundingClientRect();
    return { name, left: glyphs.left, right: glyphs.right, top: lines.top, bottom: lines.bottom };
  };
  // A numeral's glyphs: about 0.7em of cap height around the middle of its line.
  const ink = (el: HTMLElement, name: string) => {
    const r = el.getBoundingClientRect();
    const half = 0.35 * parseFloat(getComputedStyle(el).fontSize);
    const middle = (r.top + r.bottom) / 2;
    return { ...box(name, r), top: middle - half, bottom: middle + half };
  };
  const visible = (el: Element) => getComputedStyle(el).display !== "none";
  const q = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

  const words = q(".heading .word").map((el, i) => text(el, `word ${i + 1}`));
  const lines = q(".line").filter(visible).map((el, i) => box(`line ${i + 1}`, el.getBoundingClientRect()));
  const legal = q(".legal p").map((el, i) => text(el, `legal ${i + 1}`));
  const mountain = box("mountain", document.querySelector(".mountain img")!.getBoundingClientRect());
  const labels = q(".stat-label .lit").map((el, i) => box(`label ${i + 1}`, el.getBoundingClientRect()));
  const numerals = q(".numeral .lit").map((el, i) => ink(el, `numeral ${i + 1}`));
  const ball = box("ball", document.querySelector(".ball")!.getBoundingClientRect());

  const all = [...words, ...lines, ...legal, mountain, ...labels, ...numerals];
  const problems: string[] = [];
  const hit = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const [a, b] = [all[i]!, all[j]!];
      if (hit(a, b)) problems.push(`${a.name} overlaps ${b.name}`);
    }
  }
  for (const part of [...words, ...legal, mountain, ...labels, ...numerals]) {
    if (hit(ball, part)) problems.push(`ball overlaps ${part.name}`);
    if (part.right > document.documentElement.clientWidth + 0.5) problems.push(`${part.name} runs off the page`);
  }
  return problems;
}
