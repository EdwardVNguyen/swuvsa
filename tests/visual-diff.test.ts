import { PNG } from "pngjs";
import { describe, expect, it } from "vitest";
import { visualDiff } from "./visual-diff.ts";

function solid(width: number, height: number, [r, g, b]: [number, number, number]): PNG {
  const png = new PNG({ width, height });
  for (let i = 0; i < png.data.length; i += 4) png.data.set([r, g, b, 255], i);
  return png;
}

describe("visualDiff", () => {
  it("reports 0% for identical images", () => {
    const result = visualDiff(solid(4, 4, [0, 0, 0]), solid(4, 4, [0, 0, 0]));
    expect(result.diffPercent).toBe(0);
    expect(result.sizeMatches).toBe(true);
  });

  it("reports 100% for completely different images", () => {
    expect(visualDiff(solid(4, 4, [0, 0, 0]), solid(4, 4, [255, 255, 255])).diffPercent).toBe(100);
  });

  it("counts missing height as difference", () => {
    const result = visualDiff(solid(4, 2, [0, 0, 0]), solid(4, 4, [0, 0, 0]));
    expect(result.diffPercent).toBe(50);
    expect(result.sizeMatches).toBe(false);
    expect([result.heatmap.width, result.heatmap.height]).toEqual([4, 4]);
  });
});
