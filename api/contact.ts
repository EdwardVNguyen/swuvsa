import {
  CONTACT_HONEYPOT,
  CONTACT_TURNSTILE_TOKEN,
  type ContactRequest,
  type ContactResponse,
  validateContact,
} from "../src/lib/contact.ts";
import { emailSenderFor, type Email } from "./email/index.ts";
import { jsonResponse } from "./http.ts";

function reply(body: ContactResponse, status = 200, headers?: HeadersInit): Response {
  const response = jsonResponse(body, status);
  for (const [name, value] of new Headers(headers)) response.headers.set(name, value);
  return response;
}

/** Largest accepted request body, in bytes. */
const MAX_BODY_BYTES = 16 * 1024;

const isJson = (request: Request): boolean =>
  request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() === "application/json";

/** The body as text, or null when it is larger than `limit` bytes. Stops reading once past the limit. */
async function readBody(request: Request, limit: number): Promise<string | null> {
  const declared = Number(request.headers.get("content-length"));
  if (declared > limit) return null;
  if (!request.body) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body) {
    size += chunk.byteLength;
    if (size > limit) return null;
    chunks.push(chunk);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

function parseObject(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** Turnstile's published always-pass test secret. */
const TURNSTILE_TEST_SECRET = "1x0000000000000000000000000000000AA";

/**
 * The Turnstile secret to verify with. While mail is only logged (no Resend key: local dev and
 * previews, until #23 and #24), a missing secret falls back to the always-pass test secret, matching
 * the Contact page's fallback to the test site key. Real mail is never sent without the real secret.
 */
function turnstileSecret(env: Env): string {
  if (env.TURNSTILE_SECRET) return env.TURNSTILE_SECRET;
  if (!env.RESEND_API_KEY) return TURNSTILE_TEST_SECRET;
  throw new Error("TURNSTILE_SECRET is not set");
}

/** Longest token Turnstile issues. */
const MAX_TOKEN_LENGTH = 2048;

/** Whether Turnstile accepts `token`. Throws when Siteverify cannot be reached. */
async function passesTurnstile(token: unknown, ip: string | null, secret: string): Promise<boolean> {
  if (typeof token !== "string" || !token || token.length > MAX_TOKEN_LENGTH) return false;
  const response = await fetch(SITEVERIFY, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret, response: token, ...(ip && { remoteip: ip }) }),
  });
  if (!response.ok) throw new Error(`Turnstile Siteverify answered ${response.status}`);
  const outcome: { success?: unknown } = await response.json();
  return outcome.success === true;
}

/** The email the eboard receives for one submission. */
function contactEmail(env: Env, { first, last, email, subject, message }: ContactRequest): Email {
  return {
    from: env.CONTACT_FROM,
    to: env.CONTACT_TO,
    replyTo: email,
    // A header: no line breaks.
    subject: `Contact form: ${subject.replace(/[\r\n]+/g, " ")}`,
    text: `From: ${first} ${last} <${email}>\nSubject: ${subject}\n\n${message}`,
  };
}

/** POST /api/contact: checks a contact form submission and emails it to the eboard. */
export async function handleContact(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
  try {
    return await processSubmission(request, env);
  } catch (error) {
    // Logged for the owner; the sender gets no details.
    console.error("Contact: failed", error instanceof Error ? error.message : error);
    return reply({ ok: false, error: "Could not send your message. Try again later." }, 500);
  }
}

/** Every check in order, then the send. Throws only on failures the sender cannot fix. */
async function processSubmission(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return reply({ ok: false, error: "Use POST." }, 405, { Allow: "POST" });
  if (!isJson(request)) return reply({ ok: false, error: "Send JSON." }, 415);

  const text = await readBody(request, MAX_BODY_BYTES);
  if (text === null) return reply({ ok: false, error: "Message too large." }, 413);
  const body = parseObject(text);
  if (!body) return reply({ ok: false, error: "Send a JSON object." }, 400);

  // Bots fill the hidden field; tell them it worked so they do not retry.
  const honeypot = body[CONTACT_HONEYPOT];
  const filled = typeof honeypot === "string" ? honeypot.trim() !== "" : honeypot != null && honeypot !== false;
  if (filled) return reply({ ok: true });

  // Before Turnstile, so a limited sender does not spend their token.
  const ip = request.headers.get("cf-connecting-ip");
  const { success: allowed } = await env.CONTACT_RATE_LIMIT.limit({ key: ip ?? "unknown" });
  if (!allowed) return reply({ ok: false, error: "Too many messages. Try again in a minute." }, 429);

  // Before Turnstile too: the Contact page checks the same rules first, so this rarely fires.
  const validation = validateContact(body);
  if (!validation.ok) return reply({ ok: false, errors: validation.errors }, 400);

  const secret = turnstileSecret(env);
  if (!(await passesTurnstile(body[CONTACT_TURNSTILE_TOKEN], ip, secret))) {
    return reply({ ok: false, error: "Spam check failed. Reload the page and try again." }, 403);
  }

  await emailSenderFor(env).send(contactEmail(env, validation.value));
  return reply({ ok: true });
}
