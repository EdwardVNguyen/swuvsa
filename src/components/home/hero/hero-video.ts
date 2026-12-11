// Poster first, video second (ADR-0002 point 2). The server renders the poster; this swaps
// in the YouTube iframe once the page has loaded and the browser is idle, so the iframe's
// ~1 MB of third-party script never competes with the poster for LCP. Readers who asked
// for less motion or less data keep the poster and get a play button instead.
import { heroEmbedTitle } from "./embed";

interface NetworkInformation {
  saveData?: boolean;
}

function prefersPoster(): boolean {
  const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
  return matchMedia("(prefers-reduced-motion: reduce)").matches || connection?.saveData === true;
}

function afterLoadAndIdle(run: () => void): void {
  const whenIdle = () =>
    "requestIdleCallback" in window ? requestIdleCallback(run, { timeout: 2000 }) : setTimeout(run, 200);
  if (document.readyState === "complete") whenIdle();
  else addEventListener("load", whenIdle, { once: true });
}

/** Adds the iframe over the poster in the same box, so nothing moves; removes the play button, and the poster once the player has loaded. */
function swapInPlayer(hero: HTMLElement, { focus }: { focus: boolean }): void {
  const src = hero.dataset.src;
  if (!src || hero.querySelector("iframe")) return;
  const iframe = document.createElement("iframe");
  iframe.src = src;
  iframe.title = heroEmbedTitle;
  iframe.allow = "autoplay; encrypted-media; picture-in-picture";
  iframe.allowFullscreen = true;
  iframe.addEventListener("load", () => hero.querySelector("[data-hero-poster]")?.closest("picture")?.remove(), {
    once: true,
  });
  hero.querySelector("[data-hero-play]")?.remove();
  hero.append(iframe);
  if (focus) iframe.focus();
}

export function startHeroVideo(hero: HTMLElement): void {
  const play = hero.querySelector<HTMLButtonElement>("[data-hero-play]");
  if (prefersPoster()) {
    if (!play) return;
    play.hidden = false;
    play.addEventListener("click", () => swapInPlayer(hero, { focus: true }), { once: true });
    return;
  }
  afterLoadAndIdle(() => swapInPlayer(hero, { focus: false }));
}
