// Pure logic of the homepage Posts carousel (SPEC §05 Campaigns carousel), kept apart from the DOM.
import type { Post } from "../../../lib/posts.ts";

/** Where a slide sits on desktop: the big middle slot, its two neighbours, or parked off-screen. */
export type Slot = "center" | "next" | "prev" | "after" | "before";

/** Horizontal drag distance, in px, that counts as a swipe. */
export const SWIPE_THRESHOLD = 40;

export const INSTAGRAM_URL = "https://www.instagram.com/swuvsa/";

/** Wraps `i` into 0..n-1 so the carousel loops. */
export function wrap(i: number, n: number): number {
  return ((i % n) + n) % n;
}

/** The desktop slot of Post `i` when Post `current` is in the middle of `n` Posts. */
export function slotFor(i: number, current: number, n: number): Slot {
  const offset = (i - current + n) % n;
  if (offset === 0) return "center";
  if (offset === 1) return "next";
  if (offset === n - 1) return "prev";
  return offset <= 4 ? "after" : "before";
}

/** True for slots a visitor can see, and so focus. */
export const isShown = (slot: Slot): boolean =>
  slot === "center" || slot === "next" || slot === "prev";

/**
 * The picture for a Post. A video's `mediaUrl` is the video file, so its still frame
 * (`thumbnailUrl`) wins; Instagram omits `mediaUrl` for some videos, which then use it too.
 */
export function postImage(post: Post): string | undefined {
  if (post.mediaType === "VIDEO")
    return post.thumbnailUrl || post.mediaUrl || undefined;
  return post.mediaUrl || post.thumbnailUrl || undefined;
}

/** The Posts worth a card: an object with a permalink and a picture. Anything else is dropped. */
export function usablePosts(data: unknown): Post[] {
  if (!Array.isArray(data)) return [];
  return data.filter(
    (p): p is Post =>
      !!p &&
      typeof p === "object" &&
      typeof p.permalink === "string" &&
      !!postImage(p as Post),
  );
}
