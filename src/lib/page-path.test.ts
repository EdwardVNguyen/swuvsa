import { describe, expect, it } from "vitest";
import { pagePath } from "./page-path.ts";

describe("pagePath", () => {
  it("strips the .html that build.format \"file\" adds", () => {
    expect(pagePath("/events.html")).toBe("/events");
    expect(pagePath("/executive-board.html")).toBe("/executive-board");
  });

  it("maps the homepage to /", () => {
    expect(pagePath("/index.html")).toBe("/");
    expect(pagePath("/")).toBe("/");
    expect(pagePath("")).toBe("/");
  });

  it("leaves served paths unchanged", () => {
    expect(pagePath("/events")).toBe("/events");
    expect(pagePath("/partner-schools")).toBe("/partner-schools");
  });
});
