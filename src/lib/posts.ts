// A Post: one item from SWUVSA's Instagram account, served by GET /api/instagram (the 9 newest)
// and shown on the homepage. Fields mirror the Instagram API's media fields (SPEC §09), camelCased.

/** Instagram's `media_type`. */
export type PostMediaType = "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";

export interface Post {
  id: string;
  mediaType: PostMediaType;
  /** The image, or the video file. Instagram's links expire, so never store them long-term. */
  mediaUrl: string;
  /** A video's still frame; only videos have one. */
  thumbnailUrl?: string;
  /** The Post's page on instagram.com. */
  permalink: string;
  /** ISO 8601, as Instagram returns it. */
  timestamp: string;
}
