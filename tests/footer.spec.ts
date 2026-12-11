// The shared Footer (#5, SPEC §05 Footer, §00.7) on the homepage at every TEST_WIDTHS width.
import { expect, test, type Locator } from "@playwright/test";

const footerOf = (page: import("@playwright/test").Page): Locator => page.getByRole("contentinfo");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("the lotus mark over the live-text wordmark links home", async ({ page }) => {
  const home = footerOf(page).getByRole("link", { name: "SOUTHWEST IS THE BEST, home", exact: true });
  await expect(home).toHaveAttribute("href", "/");
  await expect(home.locator("img")).toHaveAttribute("alt", "");
  await expect(home).toHaveText(/SOUTHWEST\s*IS THE BEST/);
  const [mark, wordmark] = await Promise.all([home.locator("img").boundingBox(), home.getByText("SOUTHWEST").boundingBox()]);
  expect(wordmark!.y).toBeGreaterThanOrEqual(mark!.y + mark!.height);
});

test("What we do and Resources are labelled navs with link lists", async ({ page }) => {
  const footer = footerOf(page);
  const columns = {
    "What we do": [
      ["About Us", "/#about"],
      ["Events", "/events"],
    ],
    Resources: [
      ["Partner Schools", "/partner-schools"],
      ["Constitution (opens Google Doc in a new tab)", "https://docs.google.com/document/d/161rxxLj5513rF7U3Jo0xS7XygnofwD1KWAtKaIt1z3k/edit?usp=sharing"],
      ["Executive Board", "/executive-board"],
      ["CPP", "/cpp"],
    ],
  };
  for (const [label, links] of Object.entries(columns)) {
    const nav = footer.getByRole("navigation", { name: label, exact: true });
    const items = nav.getByRole("list").getByRole("listitem");
    await expect(items).toHaveCount(links.length);
    for (const [i, [name, href]] of links.entries()) {
      await expect(items.nth(i).getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
    }
  }
  await expect(footer.getByRole("heading", { level: 2 })).toHaveText(["What We Do", "Resources", "Stay Connected!"]);
});

test("Stay Connected! shows the email, then Facebook, Instagram, Discord and YouTube icons", async ({ page }) => {
  const footer = footerOf(page);
  await expect(footer.getByText("email:")).toBeVisible();
  await expect(footer.getByRole("link", { name: "eboard@swuvsa.org", exact: true })).toHaveAttribute("href", "mailto:eboard@swuvsa.org");
  const socials = footer.getByRole("list").filter({ has: page.getByRole("link", { name: /^SWUVSA on / }) });
  const links = socials.getByRole("listitem").getByRole("link");
  expect(await links.evaluateAll((as) => as.map((a) => [a.getAttribute("aria-label"), a.getAttribute("href")]))).toEqual([
    ["SWUVSA on Facebook (opens in a new tab)", "https://www.facebook.com/swuvsa"],
    ["SWUVSA on Instagram (opens in a new tab)", "https://www.instagram.com/swuvsa/"],
    ["SWUVSA on Discord (opens in a new tab)", "https://discord.com/invite/z7ECmfmKhc"],
    ["SWUVSA on YouTube (opens in a new tab)", "https://www.youtube.com/@SWUVSA"],
  ]);
  for (const svg of await links.locator("svg").all()) {
    await expect(svg).toHaveAttribute("aria-hidden", "true");
    await expect(svg).toBeVisible();
  }
  expect(await page.content()).toContain("Font Awesome Free 7.3.1 by @fontawesome, CC BY 4.0, https://fontawesome.com/license/free");
});

test("external links open in a new tab, say so, and every target is at least 2.75rem square", async ({ page }) => {
  const links = await footerOf(page).getByRole("link").all();
  expect(links.length).toBe(12);
  for (const link of links) {
    const href = (await link.getAttribute("href"))!;
    if (/^https?:/.test(href)) {
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", "noopener noreferrer");
      await expect(link).toHaveAccessibleName(/opens .*in a new tab/);
    } else {
      await expect(link).not.toHaveAttribute("target");
    }
    const box = (await link.boundingBox())!;
    expect.soft(Math.min(box.width, box.height), href).toBeGreaterThanOrEqual(44);
  }
});

test("the bottom line names the union with this year", async ({ page }) => {
  const year = new Date().getFullYear();
  await expect(footerOf(page).getByText(`The Southwest Union of Vietnamese Student Associations © ${year}`, { exact: true })).toBeVisible();
});

test("lays out per §05: four columns on desktop; logo, two link columns, then Stay Connected! on mobile", async ({ page }) => {
  const footer = footerOf(page);
  const box = async (locator: Locator) => (await locator.boundingBox())!;
  const [logo, whatWeDo, resources, connect] = await Promise.all([
    box(footer.getByRole("link", { name: "SOUTHWEST IS THE BEST, home" })),
    box(footer.getByRole("navigation", { name: "What we do", exact: true })),
    box(footer.getByRole("navigation", { name: "Resources", exact: true })),
    box(footer.getByRole("heading", { name: "Stay Connected!" })),
  ]);
  const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(2);
  near(whatWeDo.y, resources.y);
  expect(resources.x).toBeGreaterThan(whatWeDo.x + whatWeDo.width);
  if (page.viewportSize()!.width < 768) {
    expect(whatWeDo.y).toBeGreaterThan(logo.y + logo.height);
    expect(connect.y).toBeGreaterThan(resources.y + resources.height);
    near(logo.x, whatWeDo.x);
    near(connect.x, logo.x);
  } else {
    near(logo.y, whatWeDo.y);
    expect(whatWeDo.x).toBeGreaterThan(logo.x + logo.width);
    near(connect.y, whatWeDo.y);
    expect(connect.x).toBeGreaterThan(resources.x + resources.width);
  }
});
