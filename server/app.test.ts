import assert from "node:assert/strict";
import { test } from "node:test";
import { Webhook } from "standardwebhooks";
import { createApp, parseAmount, cleanConcept } from "./app.js";
import type { Config } from "./config.js";
import { EventBus, type AppEvent } from "./events.js";
import type { CreateQrInput, PeyClient } from "./pey.js";
import { Store } from "./store.js";

const SECRET = "whsec_" + Buffer.from("secreto-de-prueba-123456").toString("base64");

function setup() {
  const config: Config = {
    peyApiKey: "test",
    peyWebhookSecret: SECRET,
    driverPin: "4321",
    sessionSecret: "s".repeat(32),
    port: 0,
    dataDir: "",
    peyBaseUrl: "http://pey.invalid",
    qrExpiration: 360,
    maxAmount: 5000,
    secureCookies: false,
  };
  const calls: CreateQrInput[] = [];
  let n = 0;
  const pey: PeyClient = {
    async createQr(input) {
      calls.push(input);
      n++;
      return { id: `QR${n}`, qrString: `{"IDC":"QR${n}"}` };
    },
  };
  const store = new Store(null);
  const bus = new EventBus();
  const events: AppEvent[] = [];
  bus.subscribe((e) => events.push(e));
  const app = createApp({ config, pey, store, bus });
  return { app, calls, events, store };
}

async function login(app: ReturnType<typeof setup>["app"]) {
  const res = await app.request("/api/sesion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pin: "4321" }),
  });
  assert.equal(res.status, 200);
  return res.headers.get("set-cookie")!.split(";")[0]!;
}

function signed(payload: object, secret = SECRET, id = "msg_1") {
  const body = JSON.stringify(payload);
  const ts = new Date();
  const signature = new Webhook(secret).sign(id, ts, body);
  return {
    method: "POST",
    body,
    headers: {
      "content-type": "application/json",
      "webhook-id": id,
      "webhook-timestamp": String(Math.floor(ts.getTime() / 1000)),
      "webhook-signature": signature,
    },
  };
}

test("parseAmount y cleanConcept", () => {
  assert.equal(parseAmount(13, 5000), 13);
  assert.equal(parseAmount("25.50", 5000), 25.5);
  assert.equal(parseAmount(0, 5000), null);
  assert.equal(parseAmount(1.234, 5000), null);
  assert.equal(parseAmount(9999, 5000), null);
  assert.equal(cleanConcept("Sta Lucía–Tecámac <script>"), "Sta Lucía–Tecámac script");
  assert.equal(cleanConcept("x".repeat(60)).length, 40);
});

test("sin sesión no se puede cobrar; PIN incorrecto se rechaza", async () => {
  const { app } = setup();
  const res = await app.request("/api/cobros", { method: "POST", body: "{}" });
  assert.equal(res.status, 401);
  const bad = await app.request("/api/sesion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pin: "0000" }),
  });
  assert.equal(bad.status, 401);
});

test("crear cobro manda pesos, numRef de 1-7 dígitos y expiración >= 360", async () => {
  const { app, calls } = setup();
  const cookie = await login(app);
  const res = await app.request("/api/cobros", {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify({ amount: 13, concept: "Pasaje Sta Lucía–Tecámac" }),
  });
  assert.equal(res.status, 201);
  const cobro = await res.json();
  assert.equal(cobro.id, "QR1");
  assert.equal(cobro.status, "pendiente");
  assert.equal(calls[0]!.amount, 13);
  assert.match(calls[0]!.numRef, /^[0-9]{1,7}$/);
  assert.ok(calls[0]!.expiration >= 360);
});

test("webhook con firma válida marca pagado, emite evento y deduplica", async () => {
  const { app, events, store } = setup();
  const cookie = await login(app);
  await app.request("/api/cobros", {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify({ amount: 5, concept: "Viaje local" }),
  });
  const payload = {
    amount: 5,
    apiKeyId: "01M3QMMR6X9CBVDY1SF3G8QWNW",
    codiQrId: "QR1",
    concept: "Viaje local",
    datePaid: 1790724818,
    metadata: { clabe: "000000000000000000", bankCode: 40012 },
    numRef: "123",
    transactionId: "01M3QR8H0RH0XBCKYYD242YXNV",
    type: "codi.qr.payment_received",
  };
  const res = await app.request("/webhooks/pey", signed(payload));
  assert.equal(res.status, 200);
  assert.equal(store.getCobro("QR1")!.status, "pagado");
  const ev = events.find((e) => e.type === "pago");
  assert.ok(ev && ev.type === "pago");
  assert.equal(ev.pago.code, "XNV");
  assert.equal(ev.pago.fueraDeTiempo, false);
  assert.equal(ev.pago.banco, "BBVA");
  // No se guarda metadata del pagador
  const guardado = JSON.stringify(store.listPagos());
  assert.ok(!guardado.includes("clabe") && !guardado.includes("000000000000000000"));

  const again = await app.request("/webhooks/pey", signed(payload, SECRET, "msg_2"));
  assert.deepEqual(await again.json(), { ok: true, duplicado: true });
  assert.equal(store.listPagos().length, 1);
});

test("webhook con firma inválida o sin cabeceras se rechaza", async () => {
  const { app, store } = setup();
  const otro = "whsec_" + Buffer.from("otro-secreto").toString("base64");
  const payload = { type: "codi.qr.payment_received", transactionId: "X1", amount: 1 };
  assert.equal((await app.request("/webhooks/pey", signed(payload, otro))).status, 401);
  assert.equal(
    (await app.request("/webhooks/pey", { method: "POST", body: JSON.stringify(payload) })).status,
    401,
  );
  // cuerpo alterado después de firmar
  const req = signed(payload);
  req.body = req.body.replace('"amount":1', '"amount":1000');
  assert.equal((await app.request("/webhooks/pey", req)).status, 401);
  assert.equal(store.listPagos().length, 0);
});

test("cancelar es local y un pago tardío queda marcado fuera de tiempo", async () => {
  const { app, store } = setup();
  const cookie = await login(app);
  await app.request("/api/cobros", {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify({ amount: 25 }),
  });
  const res = await app.request("/api/cobros/QR1/cancelar", { method: "POST", headers: { cookie } });
  assert.equal((await res.json()).status, "cancelado");
  await app.request(
    "/webhooks/pey",
    signed({ type: "codi.qr.payment_received", transactionId: "T9", codiQrId: "QR1", amount: 25, datePaid: 1 }),
  );
  assert.equal(store.listPagos()[0]!.fueraDeTiempo, true);
  assert.equal(store.getCobro("QR1")!.status, "cancelado");
});

test("pago que llega después de que el timer marcó expirado cuenta como pagado a tiempo", async () => {
  const { app, store } = setup();
  const cookie = await login(app);
  await app.request("/api/cobros", {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify({ amount: 5 }),
  });
  store.expireDue(Date.now() + 10 * 60_000);
  assert.equal(store.getCobro("QR1")!.status, "expirado");
  await app.request(
    "/webhooks/pey",
    signed({ type: "codi.qr.payment_received", transactionId: "T10", codiQrId: "QR1", amount: 5, datePaid: 1 }),
  );
  assert.equal(store.getCobro("QR1")!.status, "pagado");
  assert.equal(store.listPagos()[0]!.fueraDeTiempo, false);
});
