import { notImplemented } from "./http.ts";

/** GET /api/instagram: the 9 newest Posts. TODO(#16): serve from the CACHE KV, refreshing from Instagram. */
export async function handleInstagram(_request: Request, _env: Env, _ctx: ExecutionContext): Promise<Response> {
  return notImplemented();
}

/** Weekly Cron Trigger. TODO(#16): refresh the long-lived Instagram token and store it in KV. */
export async function refreshInstagramToken(_env: Env): Promise<void> {}
