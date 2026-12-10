# Static Astro site plus a standalone Worker in `api/`

The site is built by Astro as fully static pages (no adapter, no on-demand rendering). The only server code, `/api/instagram`, `/api/contact` and the weekly Instagram token refresh, is a hand-written Cloudflare Worker in the top-level `api/` folder. One `wrangler.jsonc` serves `dist/` as Workers Static Assets and runs the Worker first only for `/api/*`. We chose this over the `@astrojs/cloudflare` adapter so every page stays a static file (best performance and SEO, no chance of a page silently becoming server-rendered), so the cron `scheduled()` handler needs no custom adapter entrypoint, and so frontend work (`src/`) and backend work (`api/`) never touch the same files when agents work in parallel.

## Consequences

- Local development runs `astro dev` and `wrangler dev` side by side, with a Vite proxy forwarding `/api` to the Worker.
- Types shared by both sides (for example the Post shape) live in `src/lib/` and are imported by `api/`; nothing in `src/` imports from `api/`.
- Homepage Posts are fetched by the browser from `/api/instagram`, not injected into the HTML at the edge, which keeps the homepage a static file.
