// The homepage About section and its accordion (#8): the "Xin Chào. Hello." intro and photo,
// then the Mission / Our Members / Vision rows from the homeAccordion collection, opened one at
// a time with pointer or keyboard, with aria-expanded and the panels kept in sync.
import { expect, test, type Page } from "@playwright/test";
import homeAccordion from "../src/content/home-accordion.json" with { type: "json" };

const about = (page: Page) => page.locator("section#about");
const rowButtons = (page: Page) => about(page).getByRole("heading", { level: 3 }).getByRole("button");
const rowButton = (page: Page, title: string) => about(page).getByRole("button", { name: title, exact: true });
/** The panel a row's button controls, found through its aria-controls. */
async function panelOf(page: Page, title: string) {
  const id = await rowButton(page, title).getAttribute("aria-controls");
  expect(id).toBeTruthy();
  return page.locator(`[id="${id}"]`);
}

/** Every row's expanded state, in order, read from the buttons and from the panels' visibility. */
async function expectOpen(page: Page, open: string | null): Promise<void> {
  for (const { title } of homeAccordion) {
    await expect(rowButton(page, title)).toHaveAttribute("aria-expanded", String(title === open));
    const panel = await panelOf(page, title);
    if (title === open) await expect(panel).toBeVisible();
    else await expect(panel).toBeHidden();
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("About is labelled by its greeting, with Xin Chào marked as Vietnamese, the intro and the photo", async ({ page }) => {
  const section = page.getByRole("region", { name: "Xin Chào. Hello." });
  await expect(section).toHaveAttribute("id", "about");
  const greeting = section.getByRole("heading", { level: 2, name: "Xin Chào. Hello." });
  await expect(greeting.locator('span[lang="vi"]')).toHaveText("Xin Chào");
  await expect(section.getByText(/^The Southwest Union of Vietnamese Student Associations, also known as SWUVSA/)).toBeVisible();

  const photo = section.getByRole("img", { name: "SWUVSA members posing together in front of a red curtain" });
  await expect(photo).toBeVisible();
  await expect(section.locator("picture source[type='image/avif']")).toHaveCount(1);
});

test("rows come from homeAccordion in order, each a button in an h3, all closed", async ({ page }) => {
  const titles = [...homeAccordion].sort((a, b) => a.order - b.order).map((row) => row.title);
  await expect(rowButtons(page)).toHaveText(titles);
  await expectOpen(page, null);
  for (const row of homeAccordion) {
    const panel = await panelOf(page, row.title);
    await expect(panel).toHaveText(row.body, { useInnerText: false });
    await expect(panel).toHaveAttribute("aria-labelledby", (await rowButton(page, row.title).getAttribute("id"))!);
  }
});

test("pointer: a click opens a row, opening another closes it, clicking the open row closes it", async ({ page }) => {
  await rowButton(page, "Mission").click();
  await expectOpen(page, "Mission");
  await expect(await panelOf(page, "Mission")).toHaveText(homeAccordion.find((row) => row.title === "Mission")!.body);

  await rowButton(page, "Our Members").click();
  await expectOpen(page, "Our Members");

  await rowButton(page, "Our Members").click();
  await expectOpen(page, null);
});

test("keyboard: Enter and Space toggle the focused row, one open at a time", async ({ page }) => {
  await rowButton(page, "Mission").focus();
  await page.keyboard.press("Enter");
  await expectOpen(page, "Mission");

  // Tab goes from the Mission button into nothing focusable in its panel, then to Our Members.
  await page.keyboard.press("Tab");
  await expect(rowButton(page, "Our Members")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(rowButton(page, "Vision")).toBeFocused();
  await page.keyboard.press("Space");
  await expectOpen(page, "Vision");

  await page.keyboard.press("Enter");
  await expectOpen(page, null);
});

test("closed panels are out of the tab order and the accessibility tree", async ({ page }) => {
  const panel = await panelOf(page, "Mission");
  await expect(panel).toHaveCSS("visibility", "hidden");
  await expect(page.getByRole("region", { name: "Mission" })).toHaveCount(0);
  await rowButton(page, "Mission").click();
  await expect(page.getByRole("region", { name: "Mission" })).toBeVisible();
});

test("an open panel pushes the rows below it down", async ({ page }) => {
  const pageTop = () =>
    rowButton(page, "Our Members").evaluate((button) => button.getBoundingClientRect().top + window.scrollY);
  const before = await pageTop();
  await rowButton(page, "Mission").click();
  await expect.poll(pageTop).toBeGreaterThan(before + 100);
});

test.describe("motion", () => {
  test("the + turns into an X over 250 ms and the panel slides over 300 ms", async ({ page }) => {
    const button = rowButton(page, "Mission");
    const icon = button.locator("svg");
    await expect(icon).toHaveCSS("transition-duration", "0.25s");
    await expect(await panelOf(page, "Mission")).toHaveCSS("transition-duration", /^0\.3s/);
    await button.click();
    await expect(icon).toHaveCSS("rotate", "45deg");
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("nothing animates", async ({ page }) => {
      const icon = rowButton(page, "Mission").locator("svg");
      await expect(icon).toHaveCSS("transition-duration", "0s");
      await expect(await panelOf(page, "Mission")).toHaveCSS("transition-duration", /^0s/);
    });
  });
});
