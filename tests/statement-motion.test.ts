// The homepage intro animation's timing and scroll math (SPEC §07), checked against worked
// examples from the Motion table and Homepage.dc.html.
import { describe, expect, it } from "vitest";
import {
  ballFrame,
  shouldRevealStats,
  shouldStartTyping,
  statFrame,
  typedCount,
} from "../src/components/home/statement/motion.ts";

describe("typedCount", () => {
  it("types the 19 characters of SOUTH WEST IS THE BEST. linearly over 2.5 s", () => {
    expect(typedCount(0, 19)).toBe(0);
    expect(typedCount(131, 19)).toBe(0); // the first character lands just after 2500 / 19 ≈ 131.6 ms
    expect(typedCount(132, 19)).toBe(1);
    expect(typedCount(1250, 19)).toBe(9); // half way: SOUTH and WEST
    expect(typedCount(2497, 19)).toBe(18);
    expect(typedCount(2498, 19)).toBe(19); // the design rounds the last 0.1% up
    expect(typedCount(10_000, 19)).toBe(19);
  });
});

describe("ballFrame", () => {
  // Desktop at 1366 px: rest 94 px, the top line ends at 292, the middle line runs 747 to 1052.
  const track = { rest: 94, topLineEnd: 292, midLineStart: 747, midLineEnd: 1052, fade: 60 };

  it("rests at the top of SOUTH until the 40% viewport point passes it", () => {
    expect(ballFrame(-500, track)).toEqual({ y: 94, opacity: 1 });
    expect(ballFrame(200, track)).toEqual({ y: 200, opacity: 1 });
  });

  it("fades out over the last 60 px of the top line and stays hidden past IS THE BEST", () => {
    expect(ballFrame(262, track).opacity).toBeCloseTo(0.5);
    expect(ballFrame(292, track).opacity).toBe(0);
    expect(ballFrame(500, track).opacity).toBe(0);
  });

  it("fades in over the first 60 px of the middle line, then out before the stats", () => {
    expect(ballFrame(777, track).opacity).toBeCloseTo(0.5);
    expect(ballFrame(900, track).opacity).toBe(1);
    expect(ballFrame(1022, track).opacity).toBeCloseTo(0.5);
  });

  it("stops where the stats begin, gone", () => {
    expect(ballFrame(5000, track)).toEqual({ y: 1052, opacity: 0 });
  });
});

describe("statFrame", () => {
  it("is hidden before its 350 ms stagger slot", () => {
    expect(statFrame(0, 0).progress).toBe(0);
    expect(statFrame(349, 1).progress).toBe(0);
    expect(statFrame(699, 2).opacity).toBe(0);
  });

  it("eases out cubically over 900 ms, reaching full opacity at half progress", () => {
    const half = statFrame(450, 0); // q = 0.5 → 1 - 0.5³ = 0.875
    expect(half.progress).toBeCloseTo(0.875);
    expect(half.opacity).toBe(1);
    expect(statFrame(900, 0).progress).toBe(1);
    expect(statFrame(1600, 2).progress).toBe(1);
  });

  it("counts up from 0 to the stat's value", () => {
    expect(statFrame(0, 0).count(6)).toBe(0);
    expect(statFrame(450, 0).count(6)).toBe(5);
    expect(statFrame(900, 0).count(6)).toBe(6);
  });
});

describe("triggers", () => {
  it("starts typing once about 25% of the section is in view", () => {
    // 1612 px section, 900 px viewport: needs 225 px visible.
    expect(shouldStartTyping({ top: 700, bottom: 2312 }, 900)).toBe(false);
    expect(shouldStartTyping({ top: 675, bottom: 2287 }, 900)).toBe(true);
    expect(shouldStartTyping({ top: -1500, bottom: 112 }, 900)).toBe(false);
  });

  it("reveals the stats when their top is 80% down the viewport and the section is on screen", () => {
    expect(shouldRevealStats(721, 2000, 900)).toBe(false);
    expect(shouldRevealStats(720, 2000, 900)).toBe(true);
    expect(shouldRevealStats(-700, 0, 900)).toBe(false);
  });
});
