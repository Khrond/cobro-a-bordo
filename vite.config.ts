import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      includeAssets: ["icon.svg", "privacidad.html"],
      manifest: {
        name: "Cobro a Bordo",
        short_name: "Cobro a Bordo",
        description: "Cobra el pasaje con CoDi desde el tablero.",
        lang: "es-MX",
        start_url: "/",
        scope: "/",
        display: "fullscreen",
        display_override: ["fullscreen", "standalone"],
        orientation: "any",
        background_color: "#0F1720",
        theme_color: "#0F1720",
        icons: [
          { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
          { src: "/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,woff2}"],
        // La API, el SSE y el webhook nunca pasan por el service worker.
        navigateFallbackDenylist: [/^\/api\//, /^\/webhooks\//, /^\/privacidad/],
        runtimeCaching: [],
      },
    }),
  ],
  server: {
    proxy: {
      "/api": { target: "http://localhost:8787", changeOrigin: false },
      "/webhooks": { target: "http://localhost:8787", changeOrigin: false },
    },
  },
});
