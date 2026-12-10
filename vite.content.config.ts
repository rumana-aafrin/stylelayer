import { resolve } from "node:path";
import { defineConfig } from "vite";

const e2e = process.env.STYLELAYER_E2E === "1";

export default defineConfig({
  publicDir: false,
  define: { __STYLELAYER_E2E__: JSON.stringify(e2e) },
  build: {
    outDir: e2e ? "dist-e2e" : "dist",
    emptyOutDir: false,
    sourcemap: true,
    lib: {
      entry: resolve(import.meta.dirname, "src/content/index.ts"),
      name: "StyleLayerContent",
      formats: ["iife"],
      fileName: () => "content.js",
    },
  },
});
