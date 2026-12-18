import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The repo root keeps the live year-recap site (index.html + plain ES modules, no build).
// The new app lives at /app/ (app/index.html + src/). In dev, Vite serves both:
//   http://localhost:5173/      -> the current year-recap landing
//   http://localhost:5173/app/  -> RunRecap 2.0 app shell
// In a build only the app is bundled; scripts/copy-legacy.mjs copies the legacy site into dist/ as-is.
// base "./" keeps asset paths relative, so the same bundle works at runrecap.site/app/ and inside Capacitor.
export default defineConfig({
  base: "./",
  plugins: [react()],
  publicDir: "public",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    assetsDir: "app/assets",
    rollupOptions: { input: { app: "app/index.html" } },
  },
  optimizeDeps: { entries: ["app/index.html"] },
  server: { port: 5173 },
});
