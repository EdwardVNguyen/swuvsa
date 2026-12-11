// Behavior for one Event's strip of Edition cards (SPEC §00.7, §05 Events page): the two
// chevrons scroll by about one card, a mouse can drag the strip (touch and trackpad scroll it
// natively), the live region says which card leads, and cards scrolled out of view are inert so
// their links leave the tab order. Nothing moves on its own.

const reducedMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** One card plus the gap before the next: the distance a chevron press scrolls. */
function cardStep(track: HTMLElement): number {
  const slides = track.querySelectorAll<HTMLElement>("[data-slide]");
  const first = slides[0];
  if (!first) return track.clientWidth;
  const next = slides[1];
  return next ? next.offsetLeft - first.offsetLeft : first.offsetWidth;
}

/** The index of the first card whose middle is at or past the strip's snap edge. */
function leadingIndex(track: HTMLElement): number {
  const slides = [...track.querySelectorAll<HTMLElement>("[data-slide]")];
  const edge = track.scrollLeft + (slides[0]?.offsetLeft ?? 0);
  const found = slides.findIndex((slide) => slide.offsetLeft + slide.offsetWidth / 2 > edge);
  return found === -1 ? slides.length - 1 : found;
}

function enableDrag(track: HTMLElement): void {
  let startX = 0;
  let startScroll = 0;
  let dragging = false;
  let moved = false;

  track.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    dragging = true;
    moved = false;
    startX = event.clientX;
    startScroll = track.scrollLeft;
  });
  track.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    const dx = event.clientX - startX;
    if (!moved && Math.abs(dx) < 4) return;
    if (!moved) {
      moved = true;
      track.setPointerCapture(event.pointerId);
      track.style.scrollSnapType = "none";
      track.style.cursor = "grabbing";
    }
    track.scrollLeft = startScroll - dx;
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    track.style.scrollSnapType = "";
    track.style.cursor = "";
  };
  track.addEventListener("pointerup", end);
  track.addEventListener("pointercancel", end);
  // A drag must not end as a click on a link inside a card.
  track.addEventListener(
    "click",
    (event) => {
      if (moved) {
        event.preventDefault();
        event.stopPropagation();
        moved = false;
      }
    },
    true,
  );
  track.addEventListener("dragstart", (event) => event.preventDefault());
}

export function initCarousel(root: HTMLElement): void {
  const track = root.querySelector<HTMLElement>("[data-track]");
  const status = root.querySelector<HTMLElement>("[data-status]");
  if (!track) return;
  const slides = [...track.querySelectorAll<HTMLElement>("[data-slide]")];

  for (const button of root.querySelectorAll<HTMLButtonElement>("[data-step]")) {
    button.addEventListener("click", () => {
      const dir = button.dataset.step === "prev" ? -1 : 1;
      track.scrollBy({ left: dir * cardStep(track), behavior: reducedMotion() ? "auto" : "smooth" });
    });
  }

  enableDrag(track);

  // Cards out of view cannot take focus; the peeking card counts as in view when half shows.
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) entry.target.toggleAttribute("inert", entry.intersectionRatio < 0.5);
    },
    { root: track, threshold: [0, 0.5, 1] },
  );
  for (const slide of slides) observer.observe(slide);

  let timer: number | undefined;
  track.addEventListener("scroll", () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (status) status.textContent = `Edition ${leadingIndex(track) + 1} of ${slides.length}`;
    }, 150);
  });
}

for (const root of document.querySelectorAll<HTMLElement>("[data-carousel]")) initCarousel(root);
