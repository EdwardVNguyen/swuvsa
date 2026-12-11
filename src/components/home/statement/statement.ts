// Plays the homepage intro animation (SPEC §07) on the markup of HomeStatement.astro, which
// renders the final state. Only `transform` and `opacity` change, plus the count-up digits,
// whose width is reserved. Under prefers-reduced-motion nothing runs: the final state stays.
import { STAT_MS, STAT_STAGGER_MS, TYPE_MS, ballFrame, shouldRevealStats, shouldStartTyping, statFrame, typedCount } from "./motion.ts";
import type { BallTrack } from "./motion.ts";

export function initStatement(layout: HTMLElement): void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const ball = layout.querySelector<HTMLElement>("[data-ball]")!;
  const lineTop = layout.querySelector<HTMLElement>("[data-line-top]")!;
  const lineMid = layout.querySelector<HTMLElement>("[data-line-mid]")!;
  const statsList = layout.querySelector<HTMLElement>("[data-stats]")!;
  const chars = [...layout.querySelectorAll<HTMLElement>(".char")];
  const carets = [...layout.querySelectorAll<HTMLElement>(".caret")];

  let track: BallTrack;
  // Positions within the layout (offsetTop ignores the ball's own transform).
  const measure = () => {
    track = {
      rest: ball.offsetTop + ball.offsetHeight / 2,
      topLineEnd: lineTop.offsetTop + lineTop.offsetHeight,
      midLineStart: lineMid.offsetTop,
      midLineEnd: lineMid.offsetTop + lineMid.offsetHeight,
      // 60 px on desktop, 30 px on mobile: set beside the breakpoints in HomeStatement.astro.
      fade: Number(getComputedStyle(layout).getPropertyValue("--ball-fade")),
    };
  };

  let typingStarted = false;
  let statsStarted = false;

  const update = () => {
    const rect = layout.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    // The ball holds a point 40% down the viewport.
    const { y, opacity } = ballFrame(0.4 * viewportHeight - rect.top, track);
    ball.style.transform = `translateY(${(y - track.rest).toFixed(2)}px)`;
    ball.style.opacity = opacity.toFixed(3);

    if (!typingStarted && shouldStartTyping(rect, viewportHeight)) {
      typingStarted = true;
      playTyping(chars, carets);
    }
    if (!statsStarted && shouldRevealStats(statsList.getBoundingClientRect().top, rect.bottom, viewportHeight)) {
      statsStarted = true;
      playStats(layout, statsList);
    }
  };

  // Passive scroll handler, at most one update per frame.
  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      update();
    });
  };

  measure();
  update();
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  // Font loading, text zoom and breakpoints all move the lines.
  new ResizeObserver(() => {
    measure();
    schedule();
  }).observe(layout);
}

/** Types SOUTH, WEST, IS, THE, BEST. over 2.5 s; caret k stands before character k. */
function playTyping(chars: HTMLElement[], carets: HTMLElement[]): void {
  let shown = 0;
  let current = carets[0]!;
  const start = performance.now();
  const frame = (now: number) => {
    const count = typedCount(now - start, chars.length);
    for (; shown < count; shown++) chars[shown]!.classList.add("is-typed");
    const caret = carets[count]!;
    if (caret !== current) {
      current.classList.remove("is-current");
      caret.classList.add("is-current");
      current = caret;
    }
    if (count < chars.length) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** Fades, raises, lights and counts up each stat in turn, then hands over to the final CSS state. */
function playStats(layout: HTMLElement, statsList: HTMLElement): void {
  const stats = [...statsList.querySelectorAll<HTMLElement>("[data-stat]")].map((stat) => ({
    stat,
    value: Number(stat.dataset.stat),
    lit: [...stat.querySelectorAll<HTMLElement>(".lit")],
    counts: [...stat.querySelectorAll<HTMLElement>("[data-count]")],
  }));
  const duration = (stats.length - 1) * STAT_STAGGER_MS + STAT_MS;
  const start = performance.now();
  const frame = (now: number) => {
    const elapsed = now - start;
    if (elapsed >= duration) {
      for (const { stat, lit, counts, value } of stats) {
        stat.style.removeProperty("opacity");
        stat.style.removeProperty("transform");
        for (const el of lit) el.style.removeProperty("opacity");
        for (const el of counts) el.dataset.text = String(value);
      }
      layout.dataset.revealed = "";
      return;
    }
    stats.forEach(({ stat, value, lit, counts }, i) => {
      const { progress, opacity, count } = statFrame(elapsed, i);
      stat.style.opacity = String(opacity);
      stat.style.transform = `translateY(calc(var(--rise) * ${(1 - progress).toFixed(4)}))`;
      for (const el of lit) el.style.opacity = progress.toFixed(4);
      for (const el of counts) el.dataset.text = String(count(value));
    });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
