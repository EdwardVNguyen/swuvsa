import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    passWithNoTests: true,
    projects: [
      {
        test: {
          name: "node",
          include: ["src/lib/**/*.test.ts", "tests/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        // api/ runs inside the Workers runtime with the bindings from wrangler.jsonc.
        plugins: [cloudflareTest({ wrangler: { configPath: "./wrangler.jsonc" } })],
        test: {
          name: "api",
          include: ["api/**/*.test.ts"],
        },
      },
    ],
  },
});
