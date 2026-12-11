import { createExecutionContext, env, waitOnExecutionContext } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CONTACT_HONEYPOT, CONTACT_TURNSTILE_TOKEN } from "../src/lib/contact.ts";
import { handleContact } from "./contact.ts";

const VALID = {
  first: "Lan",
  last: "Nguyen",
  email: "lan@example.com",
  subject: "Joining SWUVSA",
  message: "How does our Student Association join?",
  [CONTACT_TURNSTILE_TOKEN]: "XXXX.DUMMY.TOKEN.XXXX",
};

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const RESEND = "https://api.resend.com/emails";

const post = (body: unknown, headers: HeadersInit = {}): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.7", ...headers },
  body: JSON.stringify(body),
});

/** Records every outgoing fetch and answers it with `answer`. */
function stubFetch(answer: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    return answer(url, init);
  });
}

/** `env` with a rate limiter that records its keys and allows `allowed` calls. */
function withLimiter(allowed: number) {
  const keys: string[] = [];
  const limiter: RateLimit = {
    async limit({ key }) {
      keys.push(key);
      return { success: keys.length <= allowed };
    },
  };
  return { env: { ...env, CONTACT_RATE_LIMIT: limiter }, keys };
}

afterEach(() => {
  vi.restoreAllMocks();
});

async function submit(init: RequestInit, testEnv: Env = withLimiter(Infinity).env): Promise<Response> {
  const ctx = createExecutionContext();
  const response = await handleContact(new Request("https://swuvsa.test/api/contact", init), testEnv, ctx);
  await waitOnExecutionContext(ctx);
  return response;
}

describe("POST /api/contact", () => {
  it("answers anything but POST with 405", async () => {
    const response = await submit({ method: "GET" });
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST");
    expect(await response.json()).toEqual({ ok: false, error: "Use POST." });
  });

  it("answers a body that is not JSON with 415", async () => {
    const response = await submit({
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "first=Lan",
    });
    expect(response.status).toBe(415);
    expect(await response.json()).toEqual({ ok: false, error: "Send JSON." });
  });

  it("accepts a JSON content type with parameters", async () => {
    const response = await submit({
      method: "POST",
      headers: { "Content-Type": "Application/JSON; charset=utf-8" },
      body: "{}",
    });
    expect(response.status).not.toBe(415);
  });

  it("answers a body over 16 KB with 413", async () => {
    const response = await submit({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "x".repeat(16 * 1024) }),
    });
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ ok: false, error: "Message too large." });
  });

  it("answers an oversized streamed body (no Content-Length) with 413", async () => {
    const chunk = new TextEncoder().encode("x".repeat(4096));
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < 5; i++) controller.enqueue(chunk);
        controller.close();
      },
    });
    const response = await submit({ method: "POST", headers: { "Content-Type": "application/json" }, body });
    expect(response.status).toBe(413);
  });

  it("answers malformed JSON with 400", async () => {
    const response = await submit({ method: "POST", headers: { "Content-Type": "application/json" }, body: "{" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ ok: false, error: "Send a JSON object." });
  });

  it("gives a filled honeypot a fake success and sends nothing", async () => {
    const fetch = stubFetch(() => Response.json({ success: true }));
    const response = await submit(post({ ...VALID, [CONTACT_HONEYPOT]: "https://spam.example" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([1, true, ["x"]])("treats a non-text honeypot value (%j) as filled", async (value) => {
    const fetch = stubFetch(() => Response.json({ success: true }));
    const response = await submit(post({ ...VALID, [CONTACT_HONEYPOT]: value }));
    expect(await response.json()).toEqual({ ok: true });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rate-limits by the sender's IP with 429", async () => {
    const fetch = stubFetch(() => Response.json({ success: true }));
    const limited = withLimiter(0);
    const response = await submit(post(VALID), limited.env);
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ ok: false, error: "Too many messages. Try again in a minute." });
    expect(limited.keys).toEqual(["203.0.113.7"]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    ["first", "Enter your first name.", ""],
    ["last", "Enter your last name.", " "],
    ["email", "Enter your email address.", ""],
    ["email", "Enter an email address like name@example.com.", "lan@example"],
    ["subject", "Enter a subject.", ""],
    ["message", "Enter your message.", ""],
    ["first", "Enter a first name of 100 characters or fewer.", "x".repeat(101)],
    ["last", "Enter a last name of 100 characters or fewer.", "x".repeat(101)],
    ["email", "Enter an email address of 254 characters or fewer.", `${"x".repeat(250)}@x.io`],
    ["subject", "Enter a subject of 200 characters or fewer.", "x".repeat(201)],
    ["message", "Enter a message of 5,000 characters or fewer.", "x".repeat(5001)],
  ])("answers %s with 400 and %j", async (field, error, value) => {
    const fetch = stubFetch(() => Response.json({ success: true }));
    const response = await submit(post({ ...VALID, [field]: value }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ ok: false, errors: { [field]: error } });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("answers missing fields with every field error", async () => {
    stubFetch(() => Response.json({ success: true }));
    const response = await submit(post({ [CONTACT_TURNSTILE_TOKEN]: "XXXX.DUMMY.TOKEN.XXXX" }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      ok: false,
      errors: {
        first: "Enter your first name.",
        last: "Enter your last name.",
        email: "Enter your email address.",
        subject: "Enter a subject.",
        message: "Enter your message.",
      },
    });
  });

  it("answers a failed Turnstile check with 403 and sends nothing", async () => {
    const fetch = stubFetch((url) =>
      url === SITEVERIFY ? Response.json({ success: false, "error-codes": ["invalid-input-response"] }) : Response.json({ id: "x" }),
    );
    const { env: testEnv } = withLimiter(Infinity);
    const response = await submit(post(VALID), { ...testEnv, TURNSTILE_SECRET: "secret-key", RESEND_API_KEY: "re_key" });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ ok: false, error: "Spam check failed. Reload the page and try again." });
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe(SITEVERIFY);
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({
      secret: "secret-key",
      response: "XXXX.DUMMY.TOKEN.XXXX",
      remoteip: "203.0.113.7",
    });
  });

  it("answers a missing Turnstile token with 403 without asking Turnstile", async () => {
    const fetch = stubFetch(() => Response.json({ success: true }));
    const { [CONTACT_TURNSTILE_TOKEN]: _token, ...withoutToken } = VALID;
    const response = await submit(post(withoutToken));
    expect(response.status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("answers 500 when Turnstile cannot be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetch(() => new Response("Bad gateway", { status: 502 }));
    const response = await submit(post(VALID));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ ok: false, error: "Could not send your message. Try again later." });
  });

  it("verifies with Turnstile's always-pass test secret when neither secret is set (mail is only logged)", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const fetch = stubFetch(() => Response.json({ success: true }));
    const response = await submit(post(VALID));
    expect(response.status).toBe(200);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe(SITEVERIFY);
    expect(JSON.parse(String(init?.body)).secret).toBe("1x0000000000000000000000000000000AA");
  });

  it("refuses to send real mail with 500 when the Turnstile secret is missing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetch = stubFetch(() => Response.json({ success: true }));
    const response = await submit(post(VALID), { ...withLimiter(Infinity).env, RESEND_API_KEY: "re_secret" });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ ok: false, error: "Could not send your message. Try again later." });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("answers an unexpected failure with 500 JSON", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const limiter: RateLimit = {
      async limit() {
        throw new Error("rate limiter down");
      },
    };
    const response = await submit(post(VALID), { ...env, CONTACT_RATE_LIMIT: limiter });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ ok: false, error: "Could not send your message. Try again later." });
  });

  describe("sending", () => {
    const configured = () => ({ ...withLimiter(Infinity).env, TURNSTILE_SECRET: "secret-key", RESEND_API_KEY: "re_secret" });

    it("emails the eboard through Resend with Reply-To set to the sender", async () => {
      const fetch = stubFetch((url) => (url === SITEVERIFY ? Response.json({ success: true }) : Response.json({ id: "email-id" })));
      const response = await submit(post({ ...VALID, first: "  Lan " }), configured());
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ ok: true });

      expect(fetch).toHaveBeenCalledTimes(2);
      const [url, init] = fetch.mock.calls[1]!;
      expect(url).toBe(RESEND);
      expect(init?.method).toBe("POST");
      const headers = new Headers(init?.headers);
      expect(headers.get("authorization")).toBe("Bearer re_secret");
      expect(headers.get("content-type")).toBe("application/json");
      expect(JSON.parse(String(init?.body))).toEqual({
        from: env.CONTACT_FROM,
        to: ["eboard@swuvsa.org"],
        reply_to: "lan@example.com",
        subject: "Contact form: Joining SWUVSA",
        text: "From: Lan Nguyen <lan@example.com>\nSubject: Joining SWUVSA\n\nHow does our Student Association join?",
      });
    });

    it("keeps line breaks out of the email subject", async () => {
      const fetch = stubFetch((url) => (url === SITEVERIFY ? Response.json({ success: true }) : Response.json({ id: "email-id" })));
      await submit(post({ ...VALID, subject: "Hello\r\nBcc: x@example.com" }), configured());
      expect(JSON.parse(String(fetch.mock.calls[1]![1]?.body)).subject).toBe("Contact form: Hello Bcc: x@example.com");
    });

    it("answers a Resend failure with 500 and no details", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      stubFetch((url) =>
        url === SITEVERIFY
          ? Response.json({ success: true })
          : Response.json({ statusCode: 401, message: "API key re_secret is invalid", name: "validation_error" }, { status: 401 }),
      );
      const response = await submit(post(VALID), configured());
      expect(response.status).toBe(500);
      const text = await response.text();
      expect(JSON.parse(text)).toEqual({ ok: false, error: "Could not send your message. Try again later." });
      expect(text).not.toContain("re_secret");
    });

    it("answers 500 when Resend cannot be reached", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      stubFetch((url) => {
        if (url === SITEVERIFY) return Response.json({ success: true });
        throw new TypeError("Network connection lost.");
      });
      const response = await submit(post(VALID), configured());
      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({ ok: false, error: "Could not send your message. Try again later." });
    });

    it("logs the email instead of sending it when no Resend key is set", async () => {
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      const fetch = stubFetch(() => Response.json({ success: true }));
      const response = await submit(post(VALID), { ...configured(), RESEND_API_KEY: undefined });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ ok: true });
      expect(fetch.mock.calls.map(([url]) => String(url))).toEqual([SITEVERIFY]);
      expect(log).toHaveBeenCalledWith(expect.stringContaining("Contact form: Joining SWUVSA"));
    });
  });
});
