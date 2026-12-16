import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      // El service worker solo controla la app (/app/); la landing es una página normal.
      scope: "/app/",
      injectRegister: "auto",
      includeAssets: ["favicon.ico", "favicon-16.png", "favicon-32.png", "favicon-64.png", "apple-touch-icon.png", "privacidad.html"],
      manifest: {
        name: "Cobro a Bordo",
        short_name: "Cobro a Bordo",
        description: "Cobra el pasaje con CoDi desde el tablero.",
        lang: "es-MX",
        id: "/app/",
        start_url: "/app/",
        scope: "/app/",
        display: "fullscreen",
        display_override: ["fullscreen", "standalone"],
        orientation: "any",
        background_color: "#0F1720",
        theme_color: "#0F1720",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          // El dibujo deja margen de sobra, así que el mismo PNG sirve como ícono adaptable.
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,woff2}"],
        // La API, el SSE y el webhook nunca pasan por el service worker.
        navigateFallback: "/app/index.html",
        navigateFallbackAllowlist: [/^\/app(\/|$)/],
        navigateFallbackDenylist: [/^\/api\//, /^\/webhooks\//],
        runtimeCaching: [],
      },
    }),
  ],
  build: {
    rollupOptions: {
      input: {
        landing: resolve(import.meta.dirname, "index.html"),
        app: resolve(import.meta.dirname, "app/index.html"),
      },
    },
  },
  server: {
    proxy: {
      "/api": { target: "http://localhost:8787", changeOrigin: false },
      "/webhooks": { target: "http://localhost:8787", changeOrigin: false },
    },
  },
});
