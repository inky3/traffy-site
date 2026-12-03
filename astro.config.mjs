import { defineConfig } from "astro/config";
import vercel from "@astrojs/vercel";

// Most pages stay static (built once). The home page, /news, /activities and /item/* are
// rendered on request and cached by Vercel for 5 minutes (ISR), so new Notion news shows
// up without a rebuild. /img/* sets its own CDN cache headers instead.
export default defineConfig({
  output: "static",
  adapter: vercel({ isr: { expiration: 300, exclude: [/^\/img\//] } }),
  // CSS is small (~15 KB): inline it so it doesn't block the first paint
  build: { inlineStylesheets: "always" },
});
