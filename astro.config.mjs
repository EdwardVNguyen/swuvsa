// @ts-check
import sitemap from '@astrojs/sitemap';
import { defineConfig, fontProviders } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  // The only place the site URL lives (canonical and Open Graph URLs are built from it).
  site: 'https://swuvsa-website.edwardnguyen568.workers.dev',
  // Pages build to `events.html` and are served at `/events`, the routes in SPEC §00.2,
  // with no trailing-slash redirect from Workers Static Assets.
  build: { format: 'file' },
  trailingSlash: 'never',
  // Lists every built page except the 404 page (it is served for unknown URLs, not a route).
  integrations: [sitemap({ filter: (page) => !/\/404\/?$/.test(page) })],
  prefetch: { defaultStrategy: 'hover' },
  // ADR-0002: self-hosted at build time, latin + vietnamese only, only the weights and
  // styles the design files use. tokens.css maps these to --font-display / --font-body.
  fonts: [
    {
      provider: fontProviders.google(),
      name: 'Playfair Display',
      cssVariable: '--font-playfair-display',
      // 400 also serves the headings drawn at 300 (SPEC §02).
      weights: [400, 500, 600, 700],
      styles: ['normal'],
      subsets: ['latin', 'vietnamese'],
      fallbacks: ['Georgia', 'serif'],
    },
    {
      provider: fontProviders.google(),
      name: 'Montserrat',
      cssVariable: '--font-montserrat',
      // Italic is used only at 800 (the Events headline).
      weights: [400, 600, 700, 800],
      styles: ['normal', 'italic'],
      subsets: ['latin', 'vietnamese'],
      fallbacks: ['system-ui', 'sans-serif'],
    },
  ],
  vite: {
    server: {
      // ADR-0001: in development `astro dev` forwards /api to `wrangler dev` (npm run dev:api).
      proxy: { '/api': 'http://localhost:8787' },
    },
  },
});
