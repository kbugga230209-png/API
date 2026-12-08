import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

// KStrap runs inside a WebView in production (Tauri) and in a browser during dev
// preview. Both must work, so we bind 0.0.0.0 and allow any host for the preview
// proxy. No backend is proxied: in dev the app runs in MOCK mode (see src/services/api.ts).
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: false,
    allowedHosts: true,
    hmr: { clientPort: 443 },
  },
  preview: { host: "0.0.0.0", allowedHosts: true },
  build: { target: "es2022", sourcemap: false, chunkSizeWarningLimit: 900 },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/lib/test-setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
