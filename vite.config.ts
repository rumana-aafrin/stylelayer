import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { buildManifest } from "./manifest.config";

const root = import.meta.dirname;
const e2e = process.env.STYLELAYER_E2E === "1";

function manifestPlugin(): Plugin {
  return {
    name: "stylelayer-manifest",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "manifest.json", source: JSON.stringify(buildManifest({ e2e }), null, 2) });
      for (const size of [16, 32, 48, 128]) {
        this.emitFile({ type: "asset", fileName: `icons/icon-${size}.png`, source: readFileSync(resolve(root, `icons/icon-${size}.png`)) });
      }
    },
  };
}

/**
 * Build 1 of 2: side panel (React) + background service worker (ES modules).
 * The content script is built by vite.content.config.ts as a single IIFE because
 * Chrome cannot load content scripts as ES modules.
 */
export default defineConfig({
  plugins: [react(), tailwindcss(), manifestPlugin()],
  publicDir: false,
  define: { __STYLELAYER_E2E__: JSON.stringify(e2e) },
  build: {
    outDir: e2e ? "dist-e2e" : "dist",
    emptyOutDir: true,
    sourcemap: true,
    rollupOptions: {
      input: {
        sidepanel: resolve(root, "sidepanel.html"),
        background: resolve(root, "src/background/index.ts"),
      },
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "chunks/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});
