/**
 * SOLO DESARROLLO: pey simulado para probar la pantalla sin cobros reales.
 * Se activa con PEY_FAKE=1 y se niega a arrancar si NODE_ENV=production.
 */
import { randomBytes } from "node:crypto";
import type { Hono } from "hono";
import type { EventBus } from "./events.js";
import type { PeyClient } from "./pey.js";
import type { Store } from "./store.js";

export function fakePey(): PeyClient {
  return {
    async createQr(input) {
      await new Promise((r) => setTimeout(r, 400));
      const id = randomBytes(5).toString("hex").toUpperCase();
      return { id, qrString: JSON.stringify({ TYP: 20, v: { DEV: "FAKE" }, ic: { IDC: id, MONTO: input.amount } }) };
    },
  };
}

export function fakeRoutes(app: Hono, store: Store, bus: EventBus) {
  if (process.env.NODE_ENV === "production") throw new Error("PEY_FAKE no se permite en producción");
  // Simula el webhook de pago del QR indicado.
  app.post("/api/dev/pagar/:id", (c) => {
    const cobro = store.getCobro(c.req.param("id")) ?? null;
    const transactionId = "01DEV" + randomBytes(8).toString("hex").toUpperCase();
    const pago = {
      transactionId,
      code: transactionId.slice(-3),
      cobroId: cobro?.id ?? null,
      amount: cobro?.amount ?? 1,
      concept: cobro?.concept ?? "Prueba",
      paidAt: Date.now(),
      status: (c.req.query("rechazado") ? "rechazado" : "pagado") as "pagado" | "rechazado",
      fueraDeTiempo: !cobro || (cobro.status !== "pendiente" && cobro.status !== "expirado"),
      banco: ["BBVA", "Santander", "Banorte", "Nu", undefined][Math.floor(Math.random() * 5)],
    };
    if (cobro && (cobro.status === "pendiente" || cobro.status === "expirado") && pago.status === "pagado") {
      cobro.status = "pagado";
      cobro.paidAt = pago.paidAt;
      cobro.code = pago.code;
    }
    store.addPago(pago);
    bus.emit({ type: "pago", pago, cobro });
    return c.json(pago);
  });
}
