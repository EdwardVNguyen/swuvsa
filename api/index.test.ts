import { createExecutionContext, createScheduledController, env, waitOnExecutionContext } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import worker from "./index.ts";

async function request(path: string, init?: RequestInit): Promise<Response> {
  const ctx = createExecutionContext();
  // Cast: a test Request has no incoming `cf` properties.
  const incoming = new Request(`https://swuvsa.test${path}`, init) as Request<unknown, IncomingRequestCfProperties>;
  const response = await worker.fetch(incoming, env, ctx);
  await waitOnExecutionContext(ctx);
  return response;
}

describe("api router", () => {
  it("routes /api/instagram to the Instagram handler", async () => {
    // No token in the test env, so the handler serves its 9 fixture Posts.
    const response = await request("/api/instagram");
    expect(response.status).toBe(200);
    expect(await response.json()).toHaveLength(9);
  });

  it("routes /api/contact to the contact handler", async () => {
    const response = await request("/api/contact", { method: "GET" });
    expect(response.status).toBe(405);
    expect(await response.json()).toEqual({ ok: false, error: "Use POST." });
  });

  it("answers unknown /api paths with 404 JSON", async () => {
    const response = await request("/api/nope");
    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({ error: "Not found" });
  });

  it("runs the weekly token refresh on the cron trigger", async () => {
    const ctx = createExecutionContext();
    const controller = createScheduledController({ cron: "0 9 * * 1" });
    await expect(worker.scheduled(controller, env, ctx)).resolves.toBeUndefined();
    await waitOnExecutionContext(ctx);
  });
});

describe("bindings", () => {
  it("exposes every binding later issues rely on", () => {
    expect(env.CACHE).toBeDefined();
    expect(env.CONTACT_RATE_LIMIT).toBeDefined();
    expect(env.CONTACT_TO).toBe("eboard@swuvsa.org");
    expect(typeof env.CONTACT_FROM).toBe("string");
  });
});
