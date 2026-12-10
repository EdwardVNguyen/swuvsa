import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { discoverRoutes, pageName, routeForFile } from "./routes.ts";

describe("routeForFile", () => {
  it.each([
    ["index.html", "/"],
    ["partner-schools/index.html", "/partner-schools"],
    ["404.html", "/404"],
    ["a/b/index.html", "/a/b"],
  ])("%s → %s", (file, route) => {
    expect(routeForFile(file)).toBe(route);
  });
});

describe("pageName", () => {
  it("names designed routes after their design file", () => {
    expect(pageName("/")).toBe("Homepage");
    expect(pageName("/cpp")).toBe("CPP");
  });

  it("derives a name for routes without a design", () => {
    expect(pageName("/404")).toBe("404");
  });
});

describe("discoverRoutes", () => {
  it("finds every built page", () => {
    const dist = mkdtempSync(join(tmpdir(), "dist-"));
    for (const file of ["index.html", "events/index.html", "404.html", "_astro/app.js"]) {
      mkdirSync(dirname(join(dist, file)), { recursive: true });
      writeFileSync(join(dist, file), "");
    }
    expect(discoverRoutes(dist)).toEqual(["/", "/404", "/events"]);
  });

  it("fails loudly when nothing is built", () => {
    expect(() => discoverRoutes(mkdtempSync(join(tmpdir(), "dist-")))).toThrow(/npm run build/);
  });
});
