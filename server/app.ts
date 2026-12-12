import { randomInt, timingSafeEqual, createHash } from "node:crypto";
import { Hono } from "hono";
import type { Context, Next } from "hono";
import { getSignedCookie, setSignedCookie, deleteCookie } from "hono/cookie";
import { streamSSE } from "hono/streaming";
import { Webhook, WebhookVerificationError } from "standardwebhooks";
import type { Config } from "./config.js";
import { EventBus } from "./events.js";
import { PeyError, type PeyClient } from "./pey.js";
import { Store, totales, type Cobro, type Pago } from "./store.js";
import { nombreBanco } from "./bancos.js";

const SESSION_COOKIE = "cab_sesion";
const SESSION_DAYS = 30;

export interface Deps {
  config: Config;
  pey: PeyClient;
  store: Store;
  bus: EventBus;
  now?: () => number;
}

/** Límite simple de ventana fija por llave (IP o global). */
function rateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, { count: number; reset: number }>();
  return (key: string, now: number) => {
    const entry = hits.get(key);
    if (!entry || entry.reset <= now) {
      hits.set(key, { count: 1, reset: now + windowMs });
      if (hits.size > 10_000) hits.clear();
      return true;
    }
    entry.count++;
    return entry.count <= max;
  };
}

function clientIp(c: Context) {
  return (
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
    c.req.header("x-real-ip") ||
    "local"
  );
}

function sameSecret(a: string, b: string) {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** Concepto que ve quien paga en su app bancaria: máx. 40 caracteres, sin caracteres raros. */
export function cleanConcept(raw: unknown) {
  const text = typeof raw === "string" ? raw : "";
  const cleaned = text
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} .,#:()\-–/]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned || "Pasaje").slice(0, 40);
}

/** Monto en pesos con máximo 2 decimales, o null si no es válido. */
export function parseAmount(raw: unknown, max: number) {
  const n = typeof raw === "string" ? Number(raw) : raw;
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  const rounded = Math.round(n * 100) / 100;
  if (Math.abs(rounded - n) > 1e-9) return null;
  if (rounded < 0.01 || rounded > max) return null;
  return rounded;
}

export function shortCode(transactionId: string) {
  return transactionId.slice(-3).toUpperCase();
}

export function createApp(deps: Deps) {
  const { config, pey, store, bus } = deps;
  const now = deps.now ?? Date.now;
  const webhook = new Webhook(config.peyWebhookSecret);
  const loginLimit = rateLimiter(10, 10 * 60_000);
  const qrLimitIp = rateLimiter(20, 60_000);
  const qrLimitGlobal = rateLimiter(60, 60_000);

  const app = new Hono();

  app.use("*", async (c, next) => {
    await next();
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Referrer-Policy", "no-referrer");
  });

  app.get("/api/salud", (c) => c.json({ ok: true, pantallas: bus.size }));

  // ---------- Sesión del chofer ----------

  app.post("/api/sesion", async (c) => {
    if (!loginLimit(clientIp(c), now())) {
      return c.json({ error: "Demasiados intentos, espera unos minutos." }, 429);
    }
    const body = (await c.req.json().catch(() => ({}))) as any;
    const pin = typeof body?.pin === "string" ? body.pin.trim() : "";
    if (!pin || !sameSecret(pin, config.driverPin)) {
      return c.json({ error: "PIN incorrecto" }, 401);
    }
    await setSignedCookie(c, SESSION_COOKIE, "chofer", config.sessionSecret, {
      httpOnly: true,
      secure: config.secureCookies,
      sameSite: "Strict",
      path: "/",
      maxAge: SESSION_DAYS * 86_400,
    });
    return c.json({ ok: true });
  });

  app.delete("/api/sesion", (c) => {
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.json({ ok: true });
  });

  const requireSession = async (c: Context, next: Next) => {
    const value = await getSignedCookie(c, config.sessionSecret, SESSION_COOKIE);
    if (value !== "chofer") return c.json({ error: "Sesión requerida" }, 401);
    await next();
  };

  app.get("/api/sesion", requireSession, (c) => c.json({ ok: true }));

  // ---------- Cobros ----------

  app.post("/api/cobros", requireSession, async (c) => {
    const t = now();
    if (!qrLimitIp(clientIp(c), t) || !qrLimitGlobal("global", t)) {
      return c.json({ error: "Demasiados cobros seguidos, espera un momento." }, 429);
    }
    const body = (await c.req.json().catch(() => ({}))) as any;
    const amount = parseAmount(body?.amount, config.maxAmount);
    if (amount === null) {
      return c.json(
        { error: `Monto inválido (de $0.01 a $${config.maxAmount.toLocaleString("es-MX")}, máx. 2 decimales)` },
        400,
      );
    }
    const concept = cleanConcept(body?.concept);
    const numRef = String(randomInt(1, 10_000_000));

    try {
      const qr = await pey.createQr({
        amount,
        concept,
        expiration: config.qrExpiration,
        numRef,
      });
      const cobro: Cobro = {
        id: qr.id,
        qrString: qr.qrString,
        amount,
        concept,
        numRef,
        status: "pendiente",
        createdAt: t,
        expiresAt: t + config.qrExpiration * 1000,
      };
      store.addCobro(cobro);
      return c.json(cobro, 201);
    } catch (err) {
      if (err instanceof PeyError) {
        console.error("[pey] crear QR falló", err.status, err.type, err.requestId, err.message);
        const status = err.status === 429 ? 429 : 502;
        return c.json({ error: "No se pudo generar el QR, intenta de nuevo.", detalle: err.type }, status);
      }
      console.error("[pey] error de red al crear QR", err);
      return c.json({ error: "Sin conexión con pey, intenta de nuevo." }, 502);
    }
  });

  app.get("/api/cobros/:id", requireSession, (c) => {
    const cobro = store.getCobro(c.req.param("id") ?? "");
    return cobro ? c.json(cobro) : c.json({ error: "No existe" }, 404);
  });

  /** pey no permite anular un QR: cancelar es local (el QR sigue siendo pagable hasta expirar). */
  app.post("/api/cobros/:id/cancelar", requireSession, (c) => {
    const cobro = store.getCobro(c.req.param("id") ?? "");
    if (!cobro) return c.json({ error: "No existe" }, 404);
    if (cobro.status === "pendiente") {
      cobro.status = "cancelado";
      bus.emit({ type: "cobro", cobro });
    }
    return c.json(cobro);
  });

  app.get("/api/pagos", requireSession, (c) => c.json(store.listPagos()));

  /** Historial de un periodo. Los días los calcula el teléfono en su zona horaria. */
  app.get("/api/pagos/historial", requireSession, (c) => {
    const desde = Number(c.req.query("desde"));
    const hasta = Number(c.req.query("hasta"));
    if (!Number.isFinite(desde) || !Number.isFinite(hasta) || desde < 0 || hasta <= desde) {
      return c.json({ error: "Periodo inválido" }, 400);
    }
    return c.json(store.historial(desde, hasta));
  });

  /** Cortes de caja: el turno abierto (desde el último corte) y los cortes cerrados. */
  app.get("/api/cortes", requireSession, (c) => {
    const desde = store.inicioTurno(now());
    return c.json({ turno: { desde, ...totales(store.historial(desde, now() + 60_000)) }, cortes: store.listCortes() });
  });

  app.post("/api/cortes", requireSession, (c) => {
    const corte = store.cerrarTurno(now());
    console.info(`[corte] ${new Date(corte.desde).toISOString()} → ${new Date(corte.hasta).toISOString()} $${corte.total} (${corte.pagos} pagos)`);
    return c.json(corte, 201);
  });

  // ---------- Tiempo real ----------

  app.get("/api/eventos", requireSession, (c) =>
    streamSSE(c, async (stream) => {
      const queue: string[] = [];
      let wake: (() => void) | null = null;
      const unsubscribe = bus.subscribe((event) => {
        queue.push(JSON.stringify(event));
        wake?.();
      });
      stream.onAbort(() => {
        unsubscribe();
        wake?.();
      });
      await stream.writeSSE({ event: "hola", data: JSON.stringify({ t: now() }) });
      while (!stream.aborted && !stream.closed) {
        const data = queue.shift();
        if (data) {
          await stream.writeSSE({ event: "evento", data });
          continue;
        }
        await new Promise<void>((resolve) => {
          wake = resolve;
          setTimeout(resolve, 15_000);
        });
        wake = null;
        if (queue.length === 0 && !stream.aborted) await stream.write(": ping\n\n");
      }
      unsubscribe();
    }),
  );

  // ---------- Webhook de pey ----------

  // También acepta variantes comunes de la URL configurada en pey (barra final, singular).
  app.post("/webhooks/pey", (c) => recibirWebhook(c));
  app.post("/webhooks/pey/", (c) => recibirWebhook(c));
  app.post("/webhook/pey", (c) => recibirWebhook(c));
  app.post("/webhook/pey/", (c) => recibirWebhook(c));

  async function recibirWebhook(c: Context) {
    const raw = await c.req.text();
    const headers = {
      "webhook-id": c.req.header("webhook-id") ?? "",
      "webhook-timestamp": c.req.header("webhook-timestamp") ?? "",
      "webhook-signature": c.req.header("webhook-signature") ?? "",
    };
    let payload: any;
    try {
      payload = webhook.verify(raw, headers);
    } catch (err) {
      const reason = err instanceof WebhookVerificationError ? err.message : "error";
      console.warn("[webhook] firma inválida:", reason);
      return c.json({ error: "Firma inválida" }, 401);
    }

    if (payload?.type !== "codi.qr.payment_received") {
      console.info("[webhook] evento ignorado:", payload?.type);
      return c.json({ ok: true, ignorado: true });
    }

    const transactionId = String(payload.transactionId ?? headers["webhook-id"]);
    if (store.hasPago(transactionId)) return c.json({ ok: true, duplicado: true });

    const cobro = store.getCobro(String(payload.codiQrId ?? "")) ?? null;
    const amount = Number(payload.amount);
    const paidAtSec = Number(payload.datePaid);
    const code = shortCode(transactionId);
    const pago: Pago = {
      transactionId,
      code,
      cobroId: cobro?.id ?? null,
      amount: Number.isFinite(amount) ? amount : 0,
      // Solo el concepto que nosotros generamos; nunca metadata del pagador.
      concept: cobro?.concept ?? cleanConcept(payload.concept),
      // Hora de pey si es razonable (±7 días); si no, la de llegada, para que el pago no se pierda del corte.
      paidAt: Number.isFinite(paidAtSec) && Math.abs(paidAtSec * 1000 - now()) < 7 * 86_400_000 ? paidAtSec * 1000 : now(),
      status: "pagado",
      // "expirado" cuenta como vigente: el timer local pudo marcarlo antes de que llegara el aviso.
      fueraDeTiempo: !cobro || (cobro.status !== "pendiente" && cobro.status !== "expirado"),
      banco: nombreBanco(payload.metadata?.bankCode),
    };

    if (cobro && (cobro.status === "pendiente" || cobro.status === "expirado")) {
      cobro.status = "pagado";
      cobro.paidAt = pago.paidAt;
      cobro.code = code;
    }
    store.addPago(pago);
    bus.emit({ type: "pago", pago, cobro });
    console.info(`[webhook] pago ${code} $${pago.amount} qr=${payload.codiQrId}`);
    return c.json({ ok: true });
  }

  return app;
}

/** Revisa cada pocos segundos los QR vencidos y avisa a las pantallas. */
export function startExpiryTimer(store: Store, bus: EventBus, everyMs = 5_000) {
  const timer = setInterval(() => {
    for (const cobro of store.expireDue()) bus.emit({ type: "cobro", cobro });
  }, everyMs);
  timer.unref();
  return timer;
}
