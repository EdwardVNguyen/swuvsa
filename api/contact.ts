import { notImplemented } from "./http.ts";

/** POST /api/contact. TODO(#15): validate, check Turnstile and the rate limit, send with Resend. */
export async function handleContact(_request: Request, _env: Env, _ctx: ExecutionContext): Promise<Response> {
  return notImplemented();
}
