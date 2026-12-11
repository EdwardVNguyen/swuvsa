// Timing and scroll math of the homepage intro animation (SPEC §07 Motion), ported from the
// statement logic in Homepage.dc.html. Pure functions: statement.ts applies them to the DOM.

/** The typing plays once over 2.5 s (`TYPE_MS`). */
export const TYPE_MS = 2500;
/** SOUTH, WEST, IS, THE, BEST.: 19 characters. */
export const TYPED_CHARACTERS = 19;
/** Stats reveal: each stat starts 350 ms after the one before and takes 900 ms. */
export const STAT_STAGGER_MS = 350;
export const STAT_MS = 900;

/** How many characters are typed `elapsed` ms after typing started. */
export function typedCount(elapsed: number, total: number = TYPED_CHARACTERS): number {
  const progress = Math.min(1, Math.max(0, elapsed / TYPE_MS));
  // As in the design: the last 0.1% counts as done.
  return progress >= 0.999 ? total : Math.floor(total * progress);
}

/** Where the ball can be, in px from the top of the statement, all read from the rendered layout. */
export interface BallTrack {
  /** Rest position: level with the top of SOUTH (`REST`). */
  rest: number;
  /** Bottom of the top line segment (`L1END`). */
  topLineEnd: number;
  /** Top of the middle line segment (`MID`). */
  midLineStart: number;
  /** Bottom of the middle line segment, where the stats begin (`END`). */
  midLineEnd: number;
  /** Length of each fade: 60 px on desktop, 30 px on mobile. */
  fade: number;
}

/**
 * The ball's centre `y` and opacity when the point 40% down the viewport is `anchor` px below
 * the top of the statement. Tied to scroll, so scrolling back up reverses it.
 */
export function ballFrame(anchor: number, track: BallTrack): { y: number; opacity: number } {
  const { rest, topLineEnd, midLineStart, midLineEnd, fade } = track;
  const y = Math.max(rest, Math.min(midLineEnd, anchor));
  let opacity: number;
  if (y < topLineEnd - fade) opacity = 1;
  else if (y <= topLineEnd) opacity = (topLineEnd - y) / fade;
  else if (y < midLineStart) opacity = 0;
  else if (y < midLineStart + fade) opacity = (y - midLineStart) / fade;
  else if (y < midLineEnd - fade) opacity = 1;
  else opacity = Math.max(0, (midLineEnd - y) / fade);
  return { y, opacity };
}

/** Stat `index` (0-based) `elapsed` ms after the stats reveal started. */
export function statFrame(elapsed: number, index: number) {
  const linear = Math.max(0, Math.min(1, (elapsed - index * STAT_STAGGER_MS) / STAT_MS));
  // Ease-out cubic.
  const progress = 1 - (1 - linear) ** 3;
  return {
    /** 0 → 1, eased: drives the rise, the gray-to-white shift and the glow. */
    progress,
    /** Fades in over the first half of the eased progress. */
    opacity: Math.min(1, progress * 2),
    /** The numeral shown while counting up to `value`. */
    count: (value: number) => Math.round(value * progress),
  };
}

/** True once about 25% of the section (or of the viewport, if the section is taller) is in view. */
export function shouldStartTyping(rect: { top: number; bottom: number }, viewportHeight: number): boolean {
  const visible = Math.min(viewportHeight, rect.bottom) - Math.max(0, rect.top);
  return visible >= 0.25 * Math.min(rect.bottom - rect.top, viewportHeight);
}

/** True once the top of the stats is 80% down the viewport while the section is still on screen. */
export function shouldRevealStats(statsTop: number, sectionBottom: number, viewportHeight: number): boolean {
  return statsTop <= 0.8 * viewportHeight && sectionBottom > 0;
}
