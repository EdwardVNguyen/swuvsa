// The homepage Posts carousel (#9, SPEC §05 Campaigns carousel, §00.7), with /api/instagram mocked.
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(`tests/fixtures/posts/${name}.json`, "utf8"));
const isDesktop = (page: Page) => page.viewportSize()!.width >= 768;

async function open(
  page: Page,
  posts: unknown | "fail",
): Promise<{ requests: () => number }> {
  let count = 0;
  await page.route("**/api/instagram", (route) => {
    count++;
    return posts === "fail" ? route.abort() : route.fulfill({ json: posts });
  });
  await page.goto("/");
  await page.locator("[data-posts]").scrollIntoViewIfNeeded();
  return { requests: () => count };
}

const carousel = (page: Page) =>
  page.getByRole("region", { name: "Recent Instagram posts" });
const slides = (page: Page) =>
  carousel(page).locator('[aria-roledescription="slide"]');
const middle = (page: Page) =>
  carousel(page).getByRole("link", { name: /, open on Instagram/ });
const status = (page: Page) => carousel(page).locator('[aria-live="polite"]');

test("the section is labelled by its heading, and fetches the Posts once", async ({
  page,
}) => {
  const { requests } = await open(page, fixture("nine"));
  await expect(slides(page)).toHaveCount(9);
  await expect(
    page.getByRole("region", { name: "SWUVSA’S RECENT CAMPAIGNS" }),
  ).toBeVisible();
  expect(requests()).toBe(1);
});

test("the carousel is a labelled region of slides numbered '3 of 9' with a polite live region", async ({
  page,
}) => {
  await open(page, fixture("nine"));
  await expect(carousel(page)).toHaveAttribute(
    "aria-roledescription",
    "carousel",
  );
  await expect(slides(page)).toHaveCount(9);
  const labels = await slides(page).evaluateAll((els) =>
    els.map((e) => e.getAttribute("aria-label")),
  );
  expect(labels).toEqual(Array.from({ length: 9 }, (_, i) => `${i + 1} of 9`));
  await expect(status(page)).toHaveCount(1);
});

test("the first Post's card is the one that opens Instagram, in a new tab", async ({
  page,
}) => {
  await open(page, fixture("nine"));
  const link = isDesktop(page)
    ? middle(page)
    : carousel(page).getByRole("link").first();
  await expect(link).toHaveAttribute(
    "href",
    "https://www.instagram.com/swuvsa/",
  );
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", /noopener/);
  await expect(link.locator("img")).toHaveAttribute(
    "src",
    "/instagram-fixture/post-1.webp",
  );
});

test("a video without mediaUrl shows its thumbnail", async ({ page }) => {
  await open(page, fixture("video-no-media"));
  await expect(carousel(page).locator("img")).toHaveAttribute(
    "src",
    "/instagram-fixture/post-2.webp",
  );
});

test("fewer than 9 Posts show only those, with that many dots on desktop", async ({
  page,
}) => {
  await open(page, fixture("three"));
  await expect(slides(page)).toHaveCount(3);
  if (isDesktop(page))
    await expect(
      carousel(page).getByRole("button", { name: /^Show post / }),
    ).toHaveCount(3);
});

for (const [name, posts] of [
  ["no Posts", () => fixture("none")],
  ["a failed request", () => "fail" as const],
] as const) {
  test(`${name} shows a Follow us on Instagram link instead`, async ({
    page,
  }) => {
    await open(page, posts());
    const link = page.getByRole("link", { name: /Follow us on Instagram/ });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute(
      "href",
      "https://www.instagram.com/swuvsa/",
    );
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(slides(page)).toHaveCount(0);
  });
}

test("card slots are sized before data arrives, so nothing shifts", async ({
  page,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/instagram", async (route) => {
    await gate;
    await route.fulfill({ json: fixture("nine") });
  });
  await page.goto("/");
  const region = page.locator("[data-posts]");
  await region.scrollIntoViewIfNeeded();
  const before = await region.boundingBox();
  release();
  await expect(slides(page)).toHaveCount(9);
  expect(await region.boundingBox()).toEqual(before);
});

test.describe("desktop", () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name === "390", "the strip is mobile only");
  });

  test("three Posts are visible, off-screen ones are hidden and unfocusable, with 9 dots", async ({
    page,
  }) => {
    await open(page, fixture("nine"));
    await expect(carousel(page).getByRole("link")).toHaveCount(3);
    await expect(
      carousel(page).getByRole("button", { name: /^Show post / }),
    ).toHaveCount(9);
    await expect(slides(page)).toHaveCount(9);
    const hidden = await slides(page).evaluateAll((els) =>
      els
        .filter((e) => e.closest("li")!.getAttribute("aria-hidden") === "true")
        .map((e) => e.querySelector("a")!.tabIndex),
    );
    expect(hidden).toHaveLength(6);
    expect(hidden.every((t) => t === -1)).toBe(true);
  });

  test("the chevrons step through the Posts, looping, and announce the current one", async ({
    page,
  }) => {
    await open(page, fixture("nine"));
    await carousel(page).getByRole("button", { name: "Next post" }).click();
    await expect(middle(page)).toHaveAttribute("aria-label", /^Post 2 of 9/);
    await expect(status(page)).toHaveText("Post 2 of 9");
    await carousel(page).getByRole("button", { name: "Previous post" }).click();
    await carousel(page).getByRole("button", { name: "Previous post" }).click();
    await expect(middle(page)).toHaveAttribute("aria-label", /^Post 9 of 9/);
    await expect(status(page)).toHaveText("Post 9 of 9");
  });

  test("keyboard: Tab reaches the chevrons and dots, Enter activates them", async ({
    page,
  }) => {
    await open(page, fixture("nine"));
    const next = carousel(page).getByRole("button", { name: "Next post" });
    await next.focus();
    await page.keyboard.press("Enter");
    await expect(middle(page)).toHaveAttribute("aria-label", /^Post 2 of 9/);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(middle(page)).toHaveAttribute("aria-label", /^Post 1 of 9/);
    await carousel(page).getByRole("button", { name: "Show post 5" }).focus();
    await page.keyboard.press("Space");
    await expect(middle(page)).toHaveAttribute("aria-label", /^Post 5 of 9/);
    await expect(
      carousel(page).getByRole("button", { name: "Show post 5" }),
    ).toHaveAttribute("aria-current", "true");
  });

  test("clicking a side card centers it; clicking the middle card opens its permalink in a new tab", async ({
    page,
  }) => {
    await open(page, fixture("nine"));
    await carousel(page)
      .getByRole("link", { name: "Post 2 of 9, show this post" })
      .click();
    await expect(middle(page)).toHaveAttribute("aria-label", /^Post 2 of 9/);
    const popup = page.waitForEvent("popup");
    await middle(page).click();
    expect((await popup).url()).toContain("instagram.com");
  });

  test("a drag past 40 px moves one Post, a shorter one does not, and a drag never opens a link", async ({
    page,
  }) => {
    await open(page, fixture("nine"));
    const box = (await middle(page).boundingBox())!;
    const y = box.y + box.height / 2;
    const x = box.x + box.width / 2;
    const drag = async (dx: number) => {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx, y, { steps: 5 });
      await page.mouse.up();
    };
    const popup = page.waitForEvent("popup");
    await drag(-30); // too short to swipe: it is a click on the middle card
    await (await popup).close();
    await expect(middle(page)).toHaveAttribute("aria-label", /^Post 1 of 9/);
    await drag(-120);
    await expect(middle(page)).toHaveAttribute("aria-label", /^Post 2 of 9/);
    await drag(120);
    await drag(120);
    await expect(middle(page)).toHaveAttribute("aria-label", /^Post 9 of 9/);
    expect(page.context().pages()).toHaveLength(1); // the swipes opened nothing
  });

  test("cards slide over 450 ms, with no autoplay", async ({ page }) => {
    await open(page, fixture("nine"));
    await expect(page.locator("[data-posts] .slide").first()).toHaveCSS(
      "transition-duration",
      "0.45s, 0.45s, 0.45s",
    );
    await page.waitForTimeout(1500);
    await expect(middle(page)).toHaveAttribute("aria-label", /^Post 1 of 9/);
  });
});

test.describe("mobile", () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== "390", "the carousel is desktop only");
  });

  test("a native scroll-snap strip of 240 × 360 cards, without chevrons or dots", async ({
    page,
  }) => {
    await open(page, fixture("nine"));
    await expect(slides(page)).toHaveCount(9);
    const track = carousel(page).locator("ul");
    await expect(track).toHaveCSS("scroll-snap-type", "x mandatory");
    expect(await track.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
      true,
    );
    const card = (await carousel(page)
      .getByRole("link")
      .first()
      .boundingBox())!;
    expect([card.width, card.height]).toEqual([240, 360]);
    await expect(carousel(page).getByRole("button")).toHaveCount(0);
    const tabbable = await carousel(page)
      .getByRole("link")
      .evaluateAll((els) =>
        els.every((e) => (e as HTMLAnchorElement).tabIndex === 0),
      );
    expect(tabbable).toBe(true);
  });
});
