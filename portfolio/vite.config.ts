import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// `base: "./"` keeps every asset URL relative, so the built site works from any
// GitHub Pages path (/portfolio/, /API/, a user site root, or a local preview)
// without rebuilding. Absolute URLs for canonical / Open Graph tags live in index.html.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    target: "es2022",
    cssCodeSplit: false,
    assetsInlineLimit: 2048,
  },
  // Container preview hosts (e.g. *.e2b.app) proxy the dev/preview server under
  // arbitrary hostnames; this only affects `vite` / `vite preview`, never the build.
  server: { allowedHosts: true },
  preview: { allowedHosts: true },
});
