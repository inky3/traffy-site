import { defineConfig } from "astro/config";
// CSS is small (~15 KB): inline it so it doesn't block the first paint
export default defineConfig({ output: "static", build: { inlineStylesheets: "always" } });
