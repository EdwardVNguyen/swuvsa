import { handleContact } from "./contact.ts";
import { jsonResponse } from "./http.ts";
import { handleInstagram, refreshInstagramToken } from "./instagram.ts";

// Runs only for /api/* (assets.run_worker_first); everything else is a static file from dist/.
export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    switch (pathname) {
      case "/api/contact":
        return handleContact(request, env, ctx);
      case "/api/instagram":
        return handleInstagram(request, env, ctx);
      default:
        return jsonResponse({ error: "Not found" }, 404);
    }
  },

  async scheduled(_controller, env, _ctx) {
    await refreshInstagramToken(env);
  },
} satisfies ExportedHandler<Env>;
