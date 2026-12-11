import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { discoverRoutes } from "./routes.ts";

for (const route of discoverRoutes()) {
  test(`${route} has no axe violations`, async ({ page }) => {
    await page.goto(route);
    // YouTube's own player markup is not ours to fix (ADR-0002 hero embed).
    // Owner decision for #6: https://github.com/EdwardVNguyen/swuvsa/issues/6#issuecomment-7606673296
    const { violations } = await new AxeBuilder({ page }).exclude('iframe[src^="https://www.youtube-nocookie.com/"]').analyze();
    expect(violations.map(({ id, help, nodes }) => ({ id, help, targets: nodes.map((node) => node.target) }))).toEqual([]);
  });
}
