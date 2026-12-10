// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  vite: {
    server: {
      // ADR-0001: in development `astro dev` forwards /api to `wrangler dev` (npm run dev:api).
      proxy: { '/api': 'http://localhost:8787' },
    },
  },
});
