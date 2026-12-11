import type { Post, PostMediaType } from "../src/lib/posts.ts";
import fixturePosts from "./fixtures/posts.json";

// Sample Posts served until an Instagram token is configured (SPEC §09). Images live in public/instagram-fixture/.
const FIXTURE_POSTS = fixturePosts as Post[];

const POST_COUNT = 9;
const POSTS_KEY = "posts";
const TOKEN_KEY = "ig_token";
const MEDIA_FIELDS = "id,media_type,media_url,thumbnail_url,permalink,timestamp";
const GRAPH_ORIGIN = "https://graph.instagram.com";
const GRAPH_VERSION = "v27.0";

// The cached Posts are refreshed from Instagram after an hour. KV keeps them one more hour, only to serve while
// Instagram fails; then they expire, since Instagram's media URLs expire too (SPEC §09).
const FRESH_MS = 60 * 60 * 1000;
const KEEP_SECONDS = 2 * 60 * 60;

/** What KV holds under `posts`. */
interface CachedPosts {
  /** Epoch milliseconds. */
  fetchedAt: number;
  posts: Post[];
}

/** One item of Instagram's `/media` response, as far as we read it. */
interface InstagramMedia {
  id: string;
  media_type: PostMediaType;
  media_url?: string;
  thumbnail_url?: string;
  permalink: string;
  timestamp: string;
}

function postsResponse(posts: Post[]): Response {
  return Response.json(posts, { headers: { "Cache-Control": "public, max-age=300" } });
}

/** A Post, or null when Instagram gave nothing to show. */
function toPost(media: InstagramMedia): Post | null {
  // Instagram omits media_url for videos with licensed audio; show the still frame instead.
  const mediaUrl = media.media_url ?? media.thumbnail_url;
  if (!mediaUrl) return null;
  return {
    id: media.id,
    mediaType: media.media_type,
    mediaUrl,
    ...(media.thumbnail_url && { thumbnailUrl: media.thumbnail_url }),
    permalink: media.permalink,
    timestamp: media.timestamp,
  };
}

/** Newest first, at most 9. Instagram's timestamps are all UTC in one format, so they sort as strings. */
function newestPosts(media: InstagramMedia[]): Post[] {
  return media
    .map(toPost)
    .filter((post) => post !== null)
    .sort((a, b) => (a.timestamp < b.timestamp ? 1 : a.timestamp > b.timestamp ? -1 : 0))
    .slice(0, POST_COUNT);
}

/** Only the error's type: a fetch error's message could hold the request URL, and so the token. */
function errorName(error: unknown): string {
  return error instanceof Error ? error.name : "unknown error";
}

/** The 9 newest Posts from Instagram, or null when Instagram fails. Logs never include the URL: it holds the token. */
async function fetchPosts(token: string, userId: string): Promise<Post[] | null> {
  const url = new URL(`${GRAPH_ORIGIN}/${GRAPH_VERSION}/${userId}/media`);
  url.searchParams.set("fields", MEDIA_FIELDS);
  url.searchParams.set("limit", String(POST_COUNT));
  url.searchParams.set("access_token", token);
  try {
    const response = await fetch(url);
    if (!response.ok) {
      console.error(`Instagram media request failed with status ${response.status}`);
      return null;
    }
    const body: { data?: unknown } = await response.json();
    if (!Array.isArray(body.data)) {
      console.error("Instagram media response had no data list");
      return null;
    }
    return newestPosts(body.data as InstagramMedia[]);
  } catch (error) {
    console.error(`Instagram media request failed: ${errorName(error)}`);
    return null;
  }
}

/** The token the weekly refresh stored, else the first one from the IG_TOKEN secret. */
async function currentToken(env: Env): Promise<string | undefined> {
  return (await env.CACHE.get(TOKEN_KEY)) ?? env.IG_TOKEN;
}

/** GET /api/instagram: the 9 newest Posts. */
export async function handleInstagram(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
  if (request.method !== "GET") {
    return Response.json({ error: "Method not allowed" }, { status: 405, headers: { Allow: "GET" } });
  }

  const token = await currentToken(env);
  if (!token || !env.IG_USER_ID) return postsResponse(FIXTURE_POSTS);

  const cached = await env.CACHE.get<CachedPosts>(POSTS_KEY, "json");
  if (cached && Date.now() - cached.fetchedAt < FRESH_MS) return postsResponse(cached.posts);

  const posts = await fetchPosts(token, env.IG_USER_ID);
  if (!posts) return postsResponse(cached?.posts ?? []);

  const fresh: CachedPosts = { fetchedAt: Date.now(), posts };
  await env.CACHE.put(POSTS_KEY, JSON.stringify(fresh), { expirationTtl: KEEP_SECONDS });
  return postsResponse(posts);
}

/**
 * Weekly Cron Trigger. Long-lived tokens last 60 days; refreshing gives a new one, which goes to KV because a
 * Worker cannot rewrite its own secrets (SPEC §09). Throws on failure so the cron run shows as failed.
 */
export async function refreshInstagramToken(env: Env): Promise<void> {
  const token = await currentToken(env);
  if (!token) return;

  const url = new URL(`${GRAPH_ORIGIN}/refresh_access_token`);
  url.searchParams.set("grant_type", "ig_refresh_token");
  url.searchParams.set("access_token", token);
  let response: Response;
  let body: { access_token?: unknown };
  try {
    response = await fetch(url);
    body = response.ok ? await response.json() : {};
  } catch (error) {
    throw new Error(`Instagram token refresh failed: ${errorName(error)}`);
  }
  if (!response.ok) throw new Error(`Instagram token refresh failed with status ${response.status}`);
  if (typeof body.access_token !== "string" || !body.access_token) {
    throw new Error("Instagram token refresh response had no access_token");
  }
  await env.CACHE.put(TOKEN_KEY, body.access_token);
}
