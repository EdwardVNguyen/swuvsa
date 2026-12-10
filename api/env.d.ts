// Bindings declared in wrangler.jsonc, plus the secrets listed in .dev.vars.example.
interface Env {
  /** Instagram token and cached feed. */
  CACHE: KVNamespace;
  /** Limits /api/contact submissions. */
  CONTACT_RATE_LIMIT: RateLimit;
  CONTACT_TO: string;
  CONTACT_FROM: string;
  // Secrets: absent until configured.
  IG_TOKEN?: string;
  IG_USER_ID?: string;
  RESEND_API_KEY?: string;
  TURNSTILE_SECRET?: string;
}

// `env` from "cloudflare:test" in the Workers Vitest integration.
declare namespace Cloudflare {
  interface Env extends globalThis.Env {}
}
