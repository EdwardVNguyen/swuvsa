// The site shell (#2) on every built route: landmarks, one h1, the skip link, self-hosted
// fonts (ADR-0002) and no horizontal scroll at a 24 px default font or 200% zoom.
import { expect, test } from "@playwright/test";
import { discoverRoutes } from "./routes.ts";

for (const route of discoverRoutes()) {
  test.describe(route, () => {
    test("has the landmarks and exactly one h1", async ({ page }) => {
      await page.goto(route);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.getByRole("banner")).toHaveCount(1);
      await expect(page.getByRole("banner").getByRole("navigation", { name: "Main", exact: true })).toHaveCount(1);
      await expect(page.getByRole("main")).toHaveCount(1);
      await expect(page.locator("main#main")).toHaveCount(1);
      const footer = page.getByRole("contentinfo");
      await expect(footer).toHaveCount(1);
      await expect(footer.getByRole("navigation", { name: "What we do", exact: true })).toHaveCount(1);
      await expect(footer.getByRole("navigation", { name: "Resources", exact: true })).toHaveCount(1);
    });

    test("skip link is the first focusable element and moves focus to main", async ({ page }) => {
      await page.goto(route);
      await page.keyboard.press("Tab");
      const skip = page.getByRole("link", { name: "Skip to content" });
      await expect(skip).toBeFocused();
      await expect(skip).toBeInViewport();
      await page.keyboard.press("Enter");
      await expect(page.locator("main#main")).toBeFocused();
    });

    test("loads no fonts from Google", async ({ page }) => {
      const google: string[] = [];
      page.on("request", (request) => {
        // The homepage hero's YouTube player loads its own fonts (ADR-0002); only our pages count.
        // Owner decision for #6: https://github.com/EdwardVNguyen/swuvsa/issues/6#issuecomment-7606673296
        if (request.frame().url().startsWith("https://www.youtube-nocookie.com/")) return;
        if (/fonts\.(googleapis|gstatic)\.com/.test(request.url())) google.push(request.url());
      });
      await page.goto(route, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      expect(google).toEqual([]);
    });

    test("has no horizontal scroll at a 24 px default font size", async ({ page }) => {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Page.setFontSizes", { fontSizes: { standard: 24 } });
      await page.goto(route);
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe("24px");
      expect(await horizontalOverflow(page)).toBe(0);
    });

    test("has no horizontal scroll at 200% zoom", async ({ page }) => {
      // 200% zoom halves the CSS viewport and doubles the device pixel ratio.
      const { width, height } = page.viewportSize()!;
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width: Math.round(width / 2),
        height: Math.round(height / 2),
        deviceScaleFactor: 2,
        mobile: false,
      });
      await page.goto(route);
      expect(await horizontalOverflow(page)).toBe(0);
    });
  });
}

function horizontalOverflow(page: import("@playwright/test").Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}
