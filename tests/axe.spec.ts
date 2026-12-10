import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { discoverRoutes } from "./routes.ts";

for (const route of discoverRoutes()) {
  test(`${route} has no axe violations`, async ({ page }) => {
    await page.goto(route);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, help, nodes }) => ({ id, help, targets: nodes.map((node) => node.target) }))).toEqual([]);
  });
}
