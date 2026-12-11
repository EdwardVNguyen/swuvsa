import { createExecutionContext, env, reset, waitOnExecutionContext } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Post } from "../src/lib/posts.ts";
import { handleInstagram, refreshInstagramToken } from "./instagram.ts";

async function getPosts(testEnv: Env = env, init?: RequestInit): Promise<Response> {
  const ctx = createExecutionContext();
  const response = await handleInstagram(new Request("https://swuvsa.test/api/instagram", init), testEnv, ctx);
  await waitOnExecutionContext(ctx);
  return response;
}

const TOKEN = "IGAA-secret-token";
const USER_ID = "17841400000000000";
const configured: Env = { ...env, IG_TOKEN: TOKEN, IG_USER_ID: USER_ID };

/** One item of Instagram's `/media` response; `n` sets the id and how many hours before noon on 1 Dec 2026. */
function igMedia(n: number, overrides: Record<string, unknown> = {}) {
  const hour = String(12 - n).padStart(2, "0");
  return {
    id: `ig-${n}`,
    media_type: "IMAGE",
    media_url: `https://scontent.cdninstagram.com/ig-${n}.jpg`,
    permalink: `https://www.instagram.com/p/ig${n}/`,
    timestamp: `2026-12-01T${hour}:00:00+0000`,
    ...overrides,
  };
}

function instagramReplies(...responses: Response[]) {
  const spy = vi.spyOn(globalThis, "fetch");
  for (const response of responses) spy.mockResolvedValueOnce(response);
  return spy;
}

beforeEach(async () => {
  await reset();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const MINUTE = 60_000;

describe("/api/instagram methods", () => {
  it("answers anything but GET with 405 and an Allow header", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const response = await getPosts(configured, { method: "POST", body: "{}" });

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET");
    expect(await response.json()).toEqual({ error: "Method not allowed" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("GET /api/instagram with no token configured", () => {
  it("serves the 9 fixture Posts, newest first, linking to SWUVSA's Instagram", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const response = await getPosts();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("public, max-age=300");
    const posts: Post[] = await response.json();
    expect(posts).toHaveLength(9);
    expect(posts[0]).toEqual({
      id: "fixture-1",
      mediaType: "IMAGE",
      mediaUrl: "/instagram-fixture/post-1.webp",
      permalink: "https://www.instagram.com/swuvsa/",
      timestamp: "2026-01-09T18:00:00+0000",
    });
    for (const post of posts) {
      expect(post.permalink).toBe("https://www.instagram.com/swuvsa/");
      expect(post.mediaUrl).toMatch(/^\/instagram-fixture\/post-\d\.webp$/);
    }
    expect(posts.map((post) => post.timestamp)).toEqual(posts.map((post) => post.timestamp).sort().reverse());
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("GET /api/instagram with a token", () => {
  it("on a cache miss, fetches the media list with the current token, maps it to Posts and caches them", async () => {
    const fetchSpy = instagramReplies(
      Response.json({ data: [igMedia(1), igMedia(2, { media_type: "CAROUSEL_ALBUM" })], paging: { cursors: {} } }),
    );

    const response = await getPosts(configured);

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("public, max-age=300");
    const expected: Post[] = [
      {
        id: "ig-1",
        mediaType: "IMAGE",
        mediaUrl: "https://scontent.cdninstagram.com/ig-1.jpg",
        permalink: "https://www.instagram.com/p/ig1/",
        timestamp: "2026-12-01T11:00:00+0000",
      },
      {
        id: "ig-2",
        mediaType: "CAROUSEL_ALBUM",
        mediaUrl: "https://scontent.cdninstagram.com/ig-2.jpg",
        permalink: "https://www.instagram.com/p/ig2/",
        timestamp: "2026-12-01T10:00:00+0000",
      },
    ];
    expect(await response.json()).toEqual(expected);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const url = new URL(String(fetchSpy.mock.calls[0][0]));
    expect(url.origin).toBe("https://graph.instagram.com");
    expect(url.pathname).toMatch(new RegExp(`/${USER_ID}/media$`));
    expect(url.searchParams.get("fields")?.split(",").sort()).toEqual(
      ["id", "media_type", "media_url", "permalink", "thumbnail_url", "timestamp"].sort(),
    );
    expect(url.searchParams.get("access_token")).toBe(TOKEN);

    // The second request is served from KV without calling Instagram again.
    const again = await getPosts(configured);
    expect(await again.json()).toEqual(expected);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("falls back to the still frame when a video has no media URL", async () => {
    const video = igMedia(1, {
      media_type: "VIDEO",
      media_url: undefined,
      thumbnail_url: "https://scontent.cdninstagram.com/ig-1-still.jpg",
    });
    const videoWithFile = igMedia(2, {
      media_type: "VIDEO",
      media_url: "https://scontent.cdninstagram.com/ig-2.mp4",
      thumbnail_url: "https://scontent.cdninstagram.com/ig-2-still.jpg",
    });
    instagramReplies(Response.json({ data: [video, videoWithFile] }));

    const posts: Post[] = await (await getPosts(configured)).json();

    expect(posts).toEqual([
      {
        id: "ig-1",
        mediaType: "VIDEO",
        mediaUrl: "https://scontent.cdninstagram.com/ig-1-still.jpg",
        thumbnailUrl: "https://scontent.cdninstagram.com/ig-1-still.jpg",
        permalink: "https://www.instagram.com/p/ig1/",
        timestamp: "2026-12-01T11:00:00+0000",
      },
      {
        id: "ig-2",
        mediaType: "VIDEO",
        mediaUrl: "https://scontent.cdninstagram.com/ig-2.mp4",
        thumbnailUrl: "https://scontent.cdninstagram.com/ig-2-still.jpg",
        permalink: "https://www.instagram.com/p/ig2/",
        timestamp: "2026-12-01T10:00:00+0000",
      },
    ]);
  });

  it("keeps the 9 newest Posts, newest first, and skips media with nothing to show", async () => {
    const media = [3, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => igMedia(n));
    media.push(igMedia(0, { media_url: undefined }), igMedia(0, { permalink: undefined }), igMedia(0, { timestamp: undefined }));
    instagramReplies(Response.json({ data: media }));

    const posts: Post[] = await (await getPosts(configured)).json();

    expect(posts.map((post) => post.id)).toEqual(["ig-1", "ig-2", "ig-3", "ig-4", "ig-5", "ig-6", "ig-7", "ig-8", "ig-9"]);
  });

  it("uses the token the weekly refresh stored over the IG_TOKEN secret", async () => {
    await env.CACHE.put("ig_token", "IGAA-refreshed-token");
    const fetchSpy = instagramReplies(Response.json({ data: [igMedia(1)] }));

    await getPosts(configured);

    expect(new URL(String(fetchSpy.mock.calls[0][0])).searchParams.get("access_token")).toBe("IGAA-refreshed-token");
  });
});

describe("GET /api/instagram when Instagram fails", () => {
  const failures: [string, () => Promise<Response>][] = [
    ["an error status", async () => Response.json({ error: { message: "Error validating access token", code: 190 } }, { status: 400 })],
    ["a network error", async () => Promise.reject(new TypeError("Network connection lost."))],
    ["an unexpected body", async () => Response.json({ nothing: true })],
  ];

  it.each(failures)("serves [] on %s with nothing cached", async (_name, reply) => {
    vi.spyOn(globalThis, "fetch").mockImplementation(reply);

    const response = await getPosts(configured);

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("public, max-age=300");
    expect(await response.json()).toEqual([]);
  });

  it.each(failures)("serves the cached copy on %s once the hour is up", async (_name, reply) => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-01T12:00:00Z") });
    const fetchSpy = instagramReplies(Response.json({ data: [igMedia(1)] }));
    const first: Post[] = await (await getPosts(configured)).json();

    vi.setSystemTime(Date.now() + 61 * MINUTE);
    fetchSpy.mockImplementation(reply);
    const response = await getPosts(configured);

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(await response.json()).toEqual(first);
  });

  it("refreshes the cached copy from Instagram once the hour is up", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-01T12:00:00Z") });
    const fetchSpy = instagramReplies(Response.json({ data: [igMedia(2)] }), Response.json({ data: [igMedia(1)] }));
    await getPosts(configured);

    vi.setSystemTime(Date.now() + 59 * MINUTE);
    const withinTheHour: Post[] = await (await getPosts(configured)).json();
    vi.setSystemTime(Date.now() + 2 * MINUTE);
    const afterTheHour: Post[] = await (await getPosts(configured)).json();

    expect(withinTheHour.map((post) => post.id)).toEqual(["ig-2"]);
    expect(afterTheHour.map((post) => post.id)).toEqual(["ig-1"]);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});

describe("refreshInstagramToken (weekly cron)", () => {
  function refreshReply(token: string) {
    return Response.json({ access_token: token, token_type: "bearer", expires_in: 5183944 });
  }

  it("does nothing while no token is configured", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    await refreshInstagramToken(env);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(await env.CACHE.get("ig_token")).toBeNull();
  });

  it("refreshes the IG_TOKEN secret and stores the new token in KV, where the feed picks it up", async () => {
    const fetchSpy = instagramReplies(refreshReply("IGAA-new-token"), Response.json({ data: [igMedia(1)] }));

    await refreshInstagramToken(configured);

    const url = new URL(String(fetchSpy.mock.calls[0][0]));
    expect(url.origin + url.pathname).toBe("https://graph.instagram.com/refresh_access_token");
    expect(url.searchParams.get("grant_type")).toBe("ig_refresh_token");
    expect(url.searchParams.get("access_token")).toBe(TOKEN);
    expect(await env.CACHE.get("ig_token")).toBe("IGAA-new-token");

    await getPosts(configured);
    expect(new URL(String(fetchSpy.mock.calls[1][0])).searchParams.get("access_token")).toBe("IGAA-new-token");
  });

  it("refreshes the token already in KV rather than the original secret", async () => {
    await env.CACHE.put("ig_token", "IGAA-current-token");
    const fetchSpy = instagramReplies(refreshReply("IGAA-next-token"));

    await refreshInstagramToken(configured);

    expect(new URL(String(fetchSpy.mock.calls[0][0])).searchParams.get("access_token")).toBe("IGAA-current-token");
    expect(await env.CACHE.get("ig_token")).toBe("IGAA-next-token");
  });

  it("keeps the current token and fails the cron run when Instagram refuses", async () => {
    await env.CACHE.put("ig_token", "IGAA-current-token");
    instagramReplies(Response.json({ error: { message: "Session has expired", code: 190 } }, { status: 400 }));

    await expect(refreshInstagramToken(configured)).rejects.toThrow("status 400");

    expect(await env.CACHE.get("ig_token")).toBe("IGAA-current-token");
  });
});

describe("the token", () => {
  it("never appears in a response, a log line or a cron error", async () => {
    const logged: unknown[] = [];
    for (const level of ["log", "info", "warn", "error", "debug"] as const) {
      vi.spyOn(console, level).mockImplementation((...args) => void logged.push(...args));
    }
    // Instagram echoing the request URL back is the worst case for leaking it.
    const echo = (status: number) => async (input: RequestInfo | URL) =>
      new Response(JSON.stringify({ error: { message: `bad request ${String(input)}` } }), { status });
    const leaky = new TypeError(`fetch failed for https://graph.instagram.com/?access_token=${TOKEN}`);
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const bodies: string[] = [];
    const cronErrors: string[] = [];

    fetchSpy.mockImplementationOnce(async () => Response.json({ data: [igMedia(1)] }));
    bodies.push(await (await getPosts(configured)).text());
    await reset();
    fetchSpy.mockImplementationOnce(echo(400));
    bodies.push(await (await getPosts(configured)).text());
    fetchSpy.mockRejectedValueOnce(leaky);
    bodies.push(await (await getPosts(configured)).text());

    for (const reply of [echo(400), () => Promise.reject(leaky)]) {
      fetchSpy.mockImplementationOnce(reply);
      await refreshInstagramToken(configured).catch((error: unknown) => cronErrors.push(String(error)));
    }

    expect(fetchSpy).toHaveBeenCalledTimes(5);
    expect(cronErrors).toHaveLength(2);
    expect(logged.length).toBeGreaterThan(0);
    for (const output of [...bodies, ...cronErrors, ...logged.map(String)]) {
      expect(output).not.toContain(TOKEN);
    }
  });
});

