// SEO (#17) as served by the Worker: crawler files, the 404 page and the structured data.
import { expect, test } from "@playwright/test";
import { discoverRoutes } from "./routes.ts";

const pages = discoverRoutes().filter((route) => route !== "/404");

test("the sitemap lists exactly the built routes, not /404", async ({ request, baseURL }) => {
  const index = await request.get("/sitemap-index.xml");
  expect(index.status()).toBe(200);
  const sitemap = await (await request.get("/sitemap-0.xml")).text();
  const paths = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, loc]) => new URL(loc).pathname).sort();
  expect(paths).toEqual(pages);
  expect(baseURL).toBeTruthy();
});

test("robots.txt allows crawling and names the sitemap", async ({ request }) => {
  const response = await request.get("/robots.txt");
  expect(response.status()).toBe(200);
  expect(await response.text()).toMatch(/^Sitemap: https:\/\/.+\/sitemap-index\.xml$/m);
});

test("an unknown URL gets the 404 page with status 404 and no canonical", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to the homepage" })).toHaveAttribute("href", "/");
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('meta[property="og:url"]')).toHaveCount(0);
});

test("the share image is 1200 x 630", async ({ request }) => {
  const response = await request.get("/og.png");
  expect(response.status()).toBe(200);
  const png = await response.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
});

test("the homepage carries one NGO JSON-LD block", async ({ page }) => {
  await page.goto("/");
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(blocks).toHaveLength(1);
  const data = JSON.parse(blocks[0]);
  expect(data["@type"]).toBe("NGO");
  expect(data.sameAs).toHaveLength(4);
});

test("inner pages carry no structured data", async ({ page }) => {
  await page.goto("/events");
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
});
