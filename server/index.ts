import { existsSync } from "node:fs";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { createApp, startExpiryTimer } from "./app.js";
import { loadConfig } from "./config.js";
import { EventBus } from "./events.js";
import { createPeyClient } from "./pey.js";
import { fakePey, fakeRoutes } from "./fake.js";
import { Store } from "./store.js";

const config = loadConfig();
const store = new Store(config.dataDir);
const bus = new EventBus();
const fake = process.env.PEY_FAKE === "1";
const pey = fake ? fakePey() : createPeyClient({ apiKey: config.peyApiKey, baseUrl: config.peyBaseUrl });
const app = createApp({ config, pey, store, bus });
if (fake) {
  fakeRoutes(app, store, bus);
  console.warn("⚠️  PEY_FAKE=1: pey simulado, ningún cobro es real");
}

// Front compilado (Vite → dist/). En desarrollo lo sirve Vite con proxy a /api.
const webRoot = process.env.WEB_ROOT ?? "./dist";
if (existsSync(webRoot)) {
  app.use(
    "/assets/*",
    serveStatic({
      root: webRoot,
      onFound: (_path, c) => c.header("Cache-Control", "public, max-age=31536000, immutable"),
    }),
  );
  // La landing vive en "/" y la app en "/app/"; la app maneja sus propias pantallas.
  app.get("/app", (c) => c.redirect("/app/", 301));
  app.use("*", serveStatic({ root: webRoot }));
  app.get("/app/*", serveStatic({ root: webRoot, path: "app/index.html" }));
  app.get("*", (c) => (c.req.path.startsWith("/api/") ? c.json({ error: "No existe" }, 404) : c.redirect("/", 302)));
}

startExpiryTimer(store, bus);

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.info(`Cobro a Bordo escuchando en http://localhost:${info.port}`);
});
