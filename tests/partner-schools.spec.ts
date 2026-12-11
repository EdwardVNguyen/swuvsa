// The Partner Schools page (#10): summary, grid links and banner.
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/partner-schools");
});

test("shows the generated summary sentence", async ({ page }) => {
  await expect(
    page.getByText(
      "SWUVSA is made up of six partner schools: two from Arizona, two from Nevada, one from Colorado, and one from Utah.",
    ),
  ).toBeVisible();
});

test("each Partner School is one link that opens in a new tab", async ({
  page,
}) => {
  const links = page.getByRole("main").getByRole("listitem").getByRole("link");
  await expect(links).toHaveCount(6);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    await expect(link).toHaveAccessibleName(/ at .*\(opens in a new tab\)$/);
  }
  await expect(
    page.getByRole("link", {
      name: /VASA at the University of Utah \(opens in a new tab\)/,
    }),
  ).toBeVisible();
});

test("the grid has 3 columns on desktop and 2 on mobile", async ({ page }) => {
  const width = page.viewportSize()!.width;
  const tops = await page
    .locator("main li")
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
  const perRow = tops.filter((t) => t === tops[0]).length;
  expect(perRow).toBe(width >= 768 ? 3 : 2);
});

test("the logo glows on keyboard focus", async ({ page }) => {
  const link = page
    .getByRole("main")
    .getByRole("listitem")
    .getByRole("link")
    .first();
  await link.focus();
  await expect(link.locator("img")).not.toHaveCSS("box-shadow", "none");
});
