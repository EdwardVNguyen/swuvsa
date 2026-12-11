// The Executive Board page (#12): hero with the full-width gold band, then one row per
// boardMembers entry in order, with the photo's bottom fade and the 62ch bio measure.
import { expect, test } from "@playwright/test";
import boardMembers from "../src/content/board-members.json" with { type: "json" };

const members = [...boardMembers].sort((a, b) => a.order - b.order);

test.beforeEach(async ({ page }) => {
  await page.goto("/executive-board");
});

test("hero has the h1 and the group image", async ({ page }) => {
  const hero = page.getByRole("region", { name: "EXECUTIVE BOARD" });
  await expect(hero.getByRole("heading", { level: 1, name: "EXECUTIVE BOARD" })).toBeVisible();
  await expect(hero.getByRole("img", { name: /gathered around the gold and red SWUVSA lotus emblem/ })).toBeVisible();
});

test("the gold band spans the window and lines up with the emblem", async ({ page }) => {
  const hero = page.getByRole("region", { name: "EXECUTIVE BOARD" });
  const band = hero.locator(".band");
  const img = hero.locator(".group img");
  const [b, i] = [await band.boundingBox(), await img.boundingBox()];
  const viewport = page.viewportSize()!;
  expect(b!.x).toBeLessThanOrEqual(0);
  expect(b!.x + b!.width).toBeGreaterThanOrEqual(viewport.width);
  expect(b!.y - i!.y).toBeCloseTo(i!.height * 0.6377, 0);
  expect(b!.height).toBeCloseTo(i!.height * 0.0434, 0);
  await expect(band).toHaveCSS("background-color", "rgb(224, 183, 124)");
  // no horizontal page scroll from the band
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("one row per member, in order, with pronouns, role and every bio paragraph", async ({ page }) => {
  const rows = page.getByRole("region", { name: "Board members" }).getByRole("listitem");
  await expect(rows).toHaveCount(members.length);
  for (const [n, m] of members.entries()) {
    const row = rows.nth(n);
    await expect(row.getByRole("heading", { level: 2 })).toContainText(m.name);
    if (m.pronouns) await expect(row.getByRole("heading", { level: 2 })).toContainText(`(${m.pronouns})`);
    await expect(row.getByText(m.role, { exact: true })).toBeVisible();
    await expect(row.locator(".bio")).toHaveCount(m.bio.length);
    await expect(row.locator(".bio").first()).toHaveText(m.bio[0]!);
    await row.scrollIntoViewIfNeeded(); // the photos load lazily
    await expect(row.getByRole("img", { name: m.photoAlt })).toBeVisible();
  }
});

test("photo box is 4:5 with a bottom fade mask and bios stay within 62ch", async ({ page }) => {
  const row = page.getByRole("region", { name: "Board members" }).getByRole("listitem").first();
  const box = await row.locator(".photo").boundingBox();
  expect(box!.width / box!.height).toBeCloseTo(0.8, 1);
  const mask = await row.locator(".photo img").evaluate((el) => getComputedStyle(el).maskImage);
  expect(mask).toContain("linear-gradient");
  const bio = await row.locator(".bio").first().boundingBox();
  const ch = await row.locator(".bio").first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(bio!.width).toBeLessThanOrEqual(62 * ch);
});

test("layout: 5:8 columns on desktop, stacked and centered on mobile", async ({ page }) => {
  const row = page.getByRole("region", { name: "Board members" }).getByRole("listitem").first();
  const photo = (await row.locator(".photo").boundingBox())!;
  const text = (await row.locator(".text").boundingBox())!;
  if (page.viewportSize()!.width >= 768) {
    expect(text.x).toBeGreaterThan(photo.x + photo.width);
    expect(photo.width / text.width).toBeCloseTo(5 / 8, 1);
  } else {
    expect(text.y).toBeGreaterThanOrEqual(photo.y + photo.height);
    await expect(row.getByRole("heading", { level: 2 })).toHaveCSS("text-align", "center");
    await expect(row.locator(".bio").first()).toHaveCSS("text-align", "left");
  }
});
