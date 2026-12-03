import { defineConfig } from "astro/config";
import vercel from "@astrojs/vercel";

// Most pages stay static (built once). The home page, /news, /activities and /item/* are
// rendered on request and cached by Vercel for 1 hour (ISR), so new Notion news shows up
// without a rebuild; /api/refresh (a link in Notion) refreshes them at once.
// /img/* sets its own CDN cache headers instead.
export default defineConfig({
  output: "static",
  adapter: vercel({
    isr: {
      expiration: 3600,
      bypassToken: process.env.REVALIDATE_SECRET, // Vercel env, 32+ characters
      exclude: [/^\/img\//, /^\/api\//],
    },
  }),
  // CSS is small (~15 KB): inline it so it doesn't block the first paint
  build: { inlineStylesheets: "always" },
});
