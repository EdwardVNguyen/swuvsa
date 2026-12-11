/**
 * The hero's YouTube embed, exactly as SPEC §09 "Asset notes" gives it: privacy-enhanced
 * host, muted autoplay (browsers only autoplay muted video), looped through `playlist`.
 */
export const heroEmbedSrc = (youTubeId: string): string =>
  `https://www.youtube-nocookie.com/embed/${youTubeId}?autoplay=1&mute=1&loop=1&playlist=${youTubeId}&playsinline=1&rel=0`;

/** The iframe's accessible name (SPEC §09). */
export const heroEmbedTitle = "Introduction to SWUVSA";
