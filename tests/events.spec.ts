// The Events page (#11): the intro, one section per Event from the events collection, and each
// Event's carousel of Edition cards (chevrons, drag, semantics, inert off-screen cards).
import { expect, test, type Locator, type Page } from "@playwright/test";
import events from "../src/content/events.json" with { type: "json" };

const sorted = [...events].sort((a, b) => a.order - b.order);
const section = (page: Page, title: string): Locator => page.getByRole("region", { name: title, exact: true });
const track = (sec: Locator): Locator => sec.locator("[data-track]");

test.beforeEach(async ({ page }) => {
  await page.goto("/events");
});

test("one visually hidden h1, then the intro headline", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Events");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByText("Transform The Future Of SWUVSA")).toBeVisible();
  await expect(page.getByRole("img", { name: /teal shirts/ })).toBeVisible();
});

test("one section per Event, in order, each with its description and Editions newest first", async ({ page }) => {
  await expect(page.locator("main h2")).toHaveText(sorted.map((e) => e.title));
  for (const event of sorted) {
    const sec = section(page, event.title);
    await expect(sec.getByText(event.description)).toBeVisible();
    const cards = track(sec).locator("[data-slide]");
    await expect(cards).toHaveCount(event.editions.length);
    for (const [i, edition] of event.editions.entries()) {
      const card = cards.nth(i);
      await expect(card.locator(".year")).toHaveText(String(edition.year));
      await expect(card.getByRole("img")).toHaveAttribute("alt", edition.imageAlt);
      const theme = card.locator(".theme");
      if ("theme" in edition) await expect(theme).toHaveText(`“${edition.theme}”`);
      else await expect(theme).toHaveCount(0);
      const video = card.getByRole("link", { name: /Watch the recap video/ });
      if ("video" in edition) {
        await expect(video).toHaveAttribute("href", edition.video as string);
        await expect(video).toHaveAttribute("target", "_blank");
        await expect(video).toHaveAttribute("rel", "noopener noreferrer");
      } else await expect(video).toHaveCount(0);
    }
  }
});

test("carousel semantics: labelled region, slides labelled n of m, polite status", async ({ page }) => {
  const event = sorted[0]!;
  const carousel = page.locator('[aria-roledescription="carousel"]').first();
  await expect(page.getByRole("region", { name: "Summer Summit editions" })).toBeVisible();
  await expect(carousel).toHaveAttribute("aria-label", /editions$/);
  const slides = carousel.locator('[aria-roledescription="slide"]');
  await expect(slides.nth(0)).toHaveAttribute("aria-label", `1 of ${event.editions.length}`);
  await expect(carousel.locator("[data-status]")).toHaveAttribute("aria-live", "polite");
});

test("chevrons scroll by about one card, the next card peeks, off-screen cards are inert", async ({ page }) => {
  const sec = section(page, sorted[0]!.title);
  const strip = track(sec);
  const cards = strip.locator("[data-slide]");
  const next = sec.getByRole("button", { name: /^Next/ });
  const prev = sec.getByRole("button", { name: /^Previous/ });

  // The second card peeks: its left edge is inside the strip, its right edge is not.
  const second = await cards.nth(1).boundingBox();
  const stripBox = (await strip.boundingBox())!;
  expect(second!.x).toBeLessThan(stripBox.x + stripBox.width);

  const firstWidth = (await cards.nth(0).boundingBox())!.width;
  await next.click();
  await expect.poll(() => strip.evaluate((el) => el.scrollLeft)).toBeGreaterThan(firstWidth * 0.8);
  const left = await strip.evaluate((el) => el.scrollLeft);
  expect(left).toBeLessThan(firstWidth * 1.6);
  await expect(sec.locator("[data-status]")).toHaveText(/^Edition 2 of /);

  await prev.click();
  await expect.poll(() => strip.evaluate((el) => el.scrollLeft)).toBe(0);

  // The last card is out of view at the start, so it is inert and its content is unfocusable.
  await expect(cards.last()).toHaveAttribute("inert", "");
  await expect(cards.first()).not.toHaveAttribute("inert", "");
});

test("a mouse can drag the strip", async ({ page }) => {
  const strip = track(section(page, sorted[0]!.title));
  await strip.scrollIntoViewIfNeeded();
  const box = (await strip.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.9, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.1, y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => strip.evaluate((el) => el.scrollLeft)).toBeGreaterThan(50);
});

test("nothing scrolls on its own", async ({ page }) => {
  await page.waitForTimeout(1500);
  for (const event of sorted) expect(await track(section(page, event.title)).evaluate((el) => el.scrollLeft)).toBe(0);
});
