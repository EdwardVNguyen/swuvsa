// The shared Header (#4): links and names, aria-current, the homepage glow, the desktop Resources
// menu and the compact mobile menu, with pointer and keyboard, plus reduced motion.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { constitutionUrl } from "../src/lib/site.ts";

/** The desktop header applies from 48em: 768 px at the default 16 px font. */
const isDesktop = (page: Page) => page.viewportSize()!.width >= 768;
const nav = (page: Page) => page.getByRole("banner").getByRole("navigation", { name: "Main", exact: true });
const resources = (page: Page) => nav(page).getByRole("button", { name: "Resources" });
/** The Resources button, found even while the closed mobile menu hides it. */
const resourcesButton = (page: Page) => page.locator('.site-header [aria-controls="menu-resources"]');
const menuButton = (page: Page) => page.getByRole("banner").locator(".menu-button");
const resourcesMenu = (page: Page) => page.locator("#menu-resources");

/** Shows every nav link: opens the mobile menu when the header is compact, and Resources. */
async function showAllLinks(page: Page): Promise<void> {
  if (await menuButton(page).isVisible()) await menuButton(page).click();
  await resources(page).click();
}

/** Stops the next link click from navigating, so the test can check what the click closed. */
async function holdNavigation(page: Page): Promise<void> {
  await page.evaluate(() =>
    document.addEventListener("click", (event) => event.preventDefault(), { capture: true, once: true }),
  );
}

test.describe("links", () => {
  test("logo, nav links and Resources items have the right names and targets", async ({ page }) => {
    await page.goto("/events");
    const logo = page.getByRole("banner").getByRole("link", { name: "Southwest UVSA home", exact: true });
    await expect(logo).toHaveAttribute("href", "/");
    await expect(logo.locator("img")).toHaveAttribute("alt", "");

    await showAllLinks(page);
    const links = nav(page).getByRole("link");
    await expect(links).toHaveText(["About", "Events", "Partner Schools", "Constitution", "Executive Board", "CPP", "Contact"]);
    await expect(nav(page).getByRole("link", { name: "About" })).toHaveAttribute("href", "/#about");
    await expect(nav(page).getByRole("link", { name: "Events" })).toHaveAttribute("href", "/events");
    await expect(nav(page).getByRole("link", { name: "Partner Schools" })).toHaveAttribute("href", "/partner-schools");
    await expect(nav(page).getByRole("link", { name: "Executive Board" })).toHaveAttribute("href", "/executive-board");
    await expect(nav(page).getByRole("link", { name: "CPP" })).toHaveAttribute("href", "/cpp");
    await expect(nav(page).getByRole("link", { name: "Contact" })).toHaveAttribute("href", "/contact");

    const constitution = nav(page).getByRole("link", { name: "Constitution (opens Google Doc in a new tab)" });
    await expect(constitution).toHaveAttribute("href", constitutionUrl);
    await expect(constitution).toHaveAttribute("target", "_blank");
    await expect(constitution).toHaveAttribute("rel", "noopener noreferrer");
  });

  test("Constitution opens the Google Doc in a new tab", async ({ page, context }) => {
    await page.route(/docs\.google\.com/, (route) => route.fulfill({ body: "Constitution" }));
    await context.route(/docs\.google\.com/, (route) => route.fulfill({ body: "Constitution" }));
    await page.goto("/");
    await showAllLinks(page);
    const [popup] = await Promise.all([
      context.waitForEvent("page"),
      nav(page).getByRole("link", { name: /^Constitution/ }).click(),
    ]);
    expect(popup.url()).toBe(constitutionUrl);
  });
});

test.describe("aria-current", () => {
  for (const [route, label] of [
    ["/events", "Events"],
    ["/contact", "Contact"],
  ] as const) {
    test(`${route} marks ${label} as the current page`, async ({ page }) => {
      await page.goto(route);
      await expect(nav(page).locator("[aria-current]")).toHaveCount(1);
      await expect(nav(page).getByRole("link", { name: label, includeHidden: true })).toHaveAttribute(
        "aria-current",
        "page",
      );
    });
  }

  for (const [route, label] of [
    ["/partner-schools", "Partner Schools"],
    ["/executive-board", "Executive Board"],
    ["/cpp", "CPP"],
  ] as const) {
    test(`${route} marks Resources and its ${label} item as current`, async ({ page }) => {
      await page.goto(route);
      await expect(resourcesButton(page)).toHaveAttribute("aria-current", "true");
      await expect(resourcesMenu(page).locator('[aria-current="page"]')).toHaveText(label);
      await expect(nav(page).locator("[aria-current]")).toHaveCount(2);
    });
  }

  test("the homepage marks no nav link as current", async ({ page }) => {
    await page.goto("/");
    await expect(nav(page).locator("[aria-current]")).toHaveCount(0);
  });
});

test.describe("header glow", () => {
  const glow = (page: Page) =>
    page.getByRole("banner").evaluate((header) => {
      const after = getComputedStyle(header, "::after");
      return { content: after.content, shadow: after.boxShadow, background: after.backgroundColor };
    });

  test("the homepage draws the glow and hairline under the header", async ({ page }) => {
    await page.goto("/");
    const { content, shadow, background } = await glow(page);
    expect(content).toBe('""');
    expect(shadow).toBe("rgba(255, 255, 255, 0.3) 0px 6px 30px 0px");
    expect(background).toBe("rgba(255, 255, 255, 0.14)");
  });

  test("other pages have no header glow", async ({ page }) => {
    await page.goto("/events");
    expect((await glow(page)).content).toBe("none");
  });
});

test.describe("desktop Resources menu", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!isDesktop(page), "desktop only");
    await page.goto("/");
  });

  const expectOpen = async (page: Page, open: boolean) => {
    await expect(resources(page)).toHaveAttribute("aria-expanded", String(open));
    if (open) await expect(resourcesMenu(page)).toBeVisible();
    else await expect(resourcesMenu(page)).toBeHidden();
  };

  test("shows the row of links, not the menu button, and is closed on load", async ({ page }) => {
    await expect(menuButton(page)).toBeHidden();
    await expect(nav(page).getByRole("link", { name: "About" })).toBeVisible();
    await expect(resources(page)).toHaveAttribute("aria-controls", "menu-resources");
    await expectOpen(page, false);
  });

  test("hover previews the menu across the gap and closes when the pointer leaves", async ({ page }) => {
    await resources(page).hover();
    await expectOpen(page, true);
    // Cross the gap between the label and the panel, then onto an item.
    const button = (await resources(page).boundingBox())!;
    const item = (await nav(page).getByRole("link", { name: "Executive Board" }).boundingBox())!;
    await page.mouse.move(button.x + button.width / 2, item.y - 30, { steps: 5 });
    await page.mouse.move(item.x + item.width / 2, item.y + item.height / 2, { steps: 5 });
    await expectOpen(page, true);
    await page.mouse.move(10, 600);
    await expectOpen(page, false);
  });

  test("click pins the menu; clicking the label again closes it", async ({ page }) => {
    await resources(page).click();
    await expectOpen(page, true);
    await page.mouse.move(10, 600);
    await expectOpen(page, true);
    await resources(page).click();
    await expectOpen(page, false);
  });

  test("clicking outside closes the pinned menu", async ({ page }) => {
    await resources(page).click();
    await expectOpen(page, true);
    await page.mouse.click(10, 600);
    await expectOpen(page, false);
  });

  test("choosing an item closes the menu", async ({ page }) => {
    await resources(page).click();
    await holdNavigation(page);
    await nav(page).getByRole("link", { name: "Partner Schools" }).click();
    await expectOpen(page, false);
  });

  test("Enter and Space toggle it; Esc closes it and returns focus to Resources", async ({ page }) => {
    await resources(page).focus();
    await page.keyboard.press("Enter");
    await expectOpen(page, true);
    await page.keyboard.press("Space");
    await expectOpen(page, false);
    await page.keyboard.press("Space");
    await expectOpen(page, true);
    await page.keyboard.press("Tab");
    await expect(nav(page).getByRole("link", { name: "Partner Schools" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expectOpen(page, false);
    await expect(resources(page)).toBeFocused();
  });

  test("Tab moves through the items and closes the menu behind the last one", async ({ page }) => {
    await resources(page).focus();
    await page.keyboard.press("Enter");
    await expectOpen(page, true);
    for (const name of ["Partner Schools", "Constitution", "Executive Board", "CPP"]) {
      await page.keyboard.press("Tab");
      await expect(nav(page).getByRole("link", { name: new RegExp(`^${name}`) })).toBeFocused();
    }
    await page.keyboard.press("Tab");
    await expect(nav(page).getByRole("link", { name: "Contact" })).toBeFocused();
    await expectOpen(page, false);
  });

  test("the chevron flips while the menu is open", async ({ page }) => {
    const caret = resources(page).locator(".caret-desktop");
    await expect(caret).toHaveCSS("transform", "none");
    await resources(page).click();
    await expect(caret).not.toHaveCSS("transform", "none");
  });

  test("the menu and chevron fade over 200 ms", async ({ page }) => {
    await expect(resourcesMenu(page)).toHaveCSS("transition-duration", "0.2s, 0s");
    await expect(resources(page).locator(".caret-desktop")).toHaveCSS("transition-duration", "0.2s");
  });

  test("the header switches to the menu button when the links would not fit", async ({ page }) => {
    await page.addStyleTag({ content: ".site-header .link { letter-spacing: 2em !important; }" });
    await page.setViewportSize({ width: 1000, height: 900 });
    await expect(menuButton(page)).toBeVisible();
    await expect(page.getByRole("banner")).toHaveAttribute("data-compact", "");
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.addStyleTag({ content: ".site-header .link { letter-spacing: 0.01em !important; }" });
    await page.setViewportSize({ width: 1365, height: 900 });
    await expect(menuButton(page)).toBeHidden();
  });
});

test.describe("mobile menu", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(isDesktop(page), "mobile only");
    await page.goto("/");
  });

  const expectMenuOpen = async (page: Page, open: boolean) => {
    await expect(menuButton(page)).toHaveAttribute("aria-expanded", String(open));
    await expect(menuButton(page)).toHaveAccessibleName(open ? "Close menu" : "Open menu");
    if (open) await expect(page.locator("#mobile-menu")).toBeVisible();
    else await expect(page.locator("#mobile-menu")).toBeHidden();
  };

  /** Expands Resources and waits for its 300 ms slide to finish, so its links can be clicked. */
  const expandResources = async (page: Page) => {
    await resources(page).click();
    const clip = resourcesMenu(page).locator(".submenu-clip");
    await expect.poll(() => clip.evaluate((element) => element.scrollHeight - element.clientHeight)).toBe(0);
  };

  const scrollLocked = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).overflow);

  test("the menu button opens a full-screen panel and the X closes it", async ({ page }) => {
    await expect(menuButton(page)).toHaveAttribute("aria-controls", "mobile-menu");
    await expectMenuOpen(page, false);
    await menuButton(page).click();
    await expectMenuOpen(page, true);
    const header = (await page.getByRole("banner").boundingBox())!;
    // Once the 8 px slide-in has finished.
    await expect.poll(async () => (await page.locator("#mobile-menu").boundingBox())!.y).toBeCloseTo(header.y + header.height, 0);
    const panel = (await page.locator("#mobile-menu").boundingBox())!;
    expect(panel.y + panel.height).toBeCloseTo(page.viewportSize()!.height, 0);
    expect(panel.width).toBe(page.viewportSize()!.width);
    await menuButton(page).click();
    await expectMenuOpen(page, false);
  });

  test("the hamburger morphs into an X", async ({ page }) => {
    const lines = menuButton(page).locator(".menu-line");
    await expect(lines.nth(1)).toHaveCSS("opacity", "1");
    await menuButton(page).click();
    await expect(lines.nth(0)).not.toHaveCSS("transform", "none");
    await expect(lines.nth(1)).toHaveCSS("opacity", "0");
    await expect(lines.nth(2)).not.toHaveCSS("transform", "none");
  });

  test("page scroll is locked while the menu is open", async ({ page }) => {
    await menuButton(page).click();
    expect(await scrollLocked(page)).toBe("hidden");
    await menuButton(page).click();
    expect(await scrollLocked(page)).toBe("visible");
  });

  test("Resources expands in place and its chevron flips", async ({ page }) => {
    await menuButton(page).click();
    await expect(resources(page)).toHaveAttribute("aria-controls", "menu-resources");
    await expect(resourcesMenu(page)).toBeHidden();
    const contactY = async () => (await nav(page).getByRole("link", { name: "Contact" }).boundingBox())!.y;
    // Once the panel has slid in, Contact is the fourth row: 72 px header, 1 px panel border,
    // 8 px list padding, then three 64 px rows.
    await expect.poll(contactY).toBeCloseTo(72 + 1 + 8 + 3 * 64, 0);
    const before = await contactY();
    await resources(page).click();
    await expect(resources(page)).toHaveAttribute("aria-expanded", "true");
    await expect(nav(page).getByRole("link", { name: "Partner Schools" })).toBeVisible();
    await expect(resources(page).locator(".caret-mobile")).not.toHaveCSS("transform", "none");
    // The expanded links push Contact down as they slide open.
    await expect.poll(contactY).toBeGreaterThan(before + 150);
    await resources(page).press("Enter");
    await expect(resourcesMenu(page)).toBeHidden();
  });

  test("keyboard: focus is trapped in the menu; Esc closes it and returns focus", async ({ page }) => {
    await menuButton(page).focus();
    await page.keyboard.press("Enter");
    await expectMenuOpen(page, true);
    for (const name of ["About", "Events"]) {
      await page.keyboard.press("Tab");
      await expect(nav(page).getByRole("link", { name })).toBeFocused();
    }
    await page.keyboard.press("Tab");
    await expect(resources(page)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(nav(page).getByRole("link", { name: "Contact" })).toBeFocused();
    // Past the last link, focus wraps to the X; Shift+Tab wraps back.
    await page.keyboard.press("Tab");
    await expect(menuButton(page)).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(nav(page).getByRole("link", { name: "Contact" })).toBeFocused();

    await page.keyboard.press("Escape");
    await expectMenuOpen(page, false);
    await expect(menuButton(page)).toBeFocused();
    expect(await scrollLocked(page)).toBe("visible");
  });

  test("the trap includes the expanded Resources links", async ({ page }) => {
    await menuButton(page).click();
    await expandResources(page);
    await nav(page).getByRole("link", { name: "Contact" }).focus();
    await page.keyboard.press("Shift+Tab");
    await expect(nav(page).getByRole("link", { name: "CPP" })).toBeFocused();
  });

  test("choosing a link closes the menu and returns focus to the button", async ({ page }) => {
    await menuButton(page).click();
    await nav(page).getByRole("link", { name: "About" }).click();
    await expectMenuOpen(page, false);
    await expect(menuButton(page)).toBeFocused();
    await expect(page.locator("#about")).toBeInViewport();
    expect(await scrollLocked(page)).toBe("visible");

    await menuButton(page).click();
    await expandResources(page);
    await holdNavigation(page);
    await nav(page).getByRole("link", { name: "CPP" }).click();
    await expectMenuOpen(page, false);
  });
});

test("no axe violations with every menu open", async ({ page }) => {
  await page.goto("/partner-schools");
  await showAllLinks(page);
  await expect(resourcesMenu(page)).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include(".site-header").analyze();
  expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([]);
});

test.describe("mobile menu, keyboard only", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(isDesktop(page), "mobile only");
    await page.goto("/");
  });

  test("Enter on the X closes the menu", async ({ page }) => {
    await menuButton(page).focus();
    await page.keyboard.press("Enter");
    await expect(menuButton(page)).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Enter");
    await expect(menuButton(page)).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#mobile-menu")).toBeHidden();
    await expect(menuButton(page)).toBeFocused();
  });

  test("Enter on a link closes the menu and returns focus to the button", async ({ page }) => {
    await menuButton(page).focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await expect(nav(page).getByRole("link", { name: "About" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(menuButton(page)).toHaveAttribute("aria-expanded", "false");
    await expect(menuButton(page)).toBeFocused();
  });

  test("Space expands Resources and Enter on one of its links closes the menu", async ({ page }) => {
    await menuButton(page).focus();
    await page.keyboard.press("Enter");
    for (let i = 0; i < 3; i++) await page.keyboard.press("Tab");
    await expect(resources(page)).toBeFocused();
    await page.keyboard.press("Space");
    await expect(resources(page)).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Tab");
    await expect(nav(page).getByRole("link", { name: "Partner Schools" })).toBeFocused();
    await holdNavigation(page);
    await page.keyboard.press("Enter");
    await expect(menuButton(page)).toHaveAttribute("aria-expanded", "false");
    await expect(menuButton(page)).toBeFocused();
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("nothing in the header animates", async ({ page }) => {
    await page.goto("/");
    await showAllLinks(page);
    const selectors = [".menu-line", ".link", ".caret-desktop", ".caret-mobile", ".submenu", ".submenu-link"];
    for (const selector of selectors) {
      const durations = await page
        .locator(`.site-header ${selector}`)
        .evaluateAll((elements) => elements.map((element) => getComputedStyle(element).transitionDuration));
      for (const duration of durations) expect(duration.split(", ").every((d) => d === "0s"), selector).toBe(true);
    }
    await expect(page.locator("#mobile-menu")).toHaveCSS("animation-name", "none");
  });
});

test.describe("large text", () => {
  test("at a 24 px default font the nav fits in a row or collapses behind the menu button", async ({ page }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Page.setFontSizes", { fontSizes: { standard: 24 } });
    await page.goto("/");
    await expectUsableNav(page);
  });

  test("at 200% zoom the nav collapses behind the menu button", async ({ page }) => {
    const { width, height } = page.viewportSize()!;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: Math.round(width / 2),
      height: Math.round(height / 2),
      deviceScaleFactor: 2,
      mobile: false,
    });
    await page.goto("/");
    await expect(menuButton(page)).toBeVisible();
    await expectUsableNav(page);
  });
});

/**
 * Either the menu button shows and its menu works from the keyboard (open, reach Contact, Esc),
 * or every link sits right of the logo.
 */
async function expectUsableNav(page: Page): Promise<void> {
  if (await menuButton(page).isVisible()) {
    await menuButton(page).focus();
    await page.keyboard.press("Enter");
    const contact = nav(page).getByRole("link", { name: "Contact" });
    for (let i = 0; i < 4; i++) await page.keyboard.press("Tab");
    await expect(contact).toBeFocused();
    await expect(contact).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(menuButton(page)).toBeFocused();
    return;
  }
  const logo = (await page.getByRole("link", { name: "Southwest UVSA home" }).boundingBox())!;
  const about = (await nav(page).getByRole("link", { name: "About" }).boundingBox())!;
  const contact = (await nav(page).getByRole("link", { name: "Contact" }).boundingBox())!;
  expect(about.x).toBeGreaterThan(logo.x + logo.width);
  expect(contact.x + contact.width).toBeLessThanOrEqual(page.viewportSize()!.width);
}
