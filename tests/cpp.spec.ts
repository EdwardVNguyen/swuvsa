// The CPP page body (#13, SPEC §05 CPP page) at every TEST_WIDTHS width.
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/cpp");
});

const body = (page: import("@playwright/test").Page) => page.locator("section[aria-labelledby='cpp-heading']");

test("one h1, the description and the beneficiary button", async ({ page }) => {
  const section = body(page);
  await expect(section.getByRole("heading", { level: 1 })).toHaveText("Collective Philanthropy Project (CPP)");
  await expect(section.locator("p")).toContainText("annual initiative");
  const button = section.getByRole("link", { name: "2025–2026 Beneficiary: VNAH (opens in a new tab)" });
  await expect(button).toHaveText("2025–2026 Beneficiary");
  await expect(button).toHaveAttribute("href", "https://www.vnah-hev.org/");
  await expect(button).toHaveAttribute("target", "_blank");
  await expect(button).toHaveClass(/button/);
});

test("the column is at most 55rem and the photo is decorative at 28% opacity", async ({ page }) => {
  const section = body(page);
  const column = await section.locator("h1").locator("..").boundingBox();
  expect(column!.width).toBeLessThanOrEqual(880.5);
  const photo = section.locator("img");
  await expect(photo).toHaveAttribute("alt", "");
  await expect(photo).toHaveCSS("opacity", "0.28");
  await expect(photo).toHaveCSS("object-position", /40%/);
});

test("the photo reaches both window edges at wide windows", async ({ page }) => {
  for (const width of [1920, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    const box = await body(page).locator("img").boundingBox();
    expect(box!.x).toBe(0);
    expect(box!.width).toBe(width);
  }
});
