import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

export type CobroStatus = "pendiente" | "pagado" | "expirado" | "cancelado";

export interface Cobro {
  /** IDC de Banxico devuelto por pey (codiQrId en el webhook). */
  id: string;
  qrString: string;
  amount: number;
  concept: string;
  numRef: string;
  status: CobroStatus;
  createdAt: number;
  expiresAt: number;
  paidAt?: number;
  /** Código corto del pago que lo liquidó, p. ej. "A7X". */
  code?: string;
}

export interface Pago {
  transactionId: string;
  /** Código corto para mostrar: últimos caracteres del transactionId. */
  code: string;
  cobroId: string | null;
  amount: number;
  concept: string;
  /** ms epoch */
  paidAt: number;
  status: "pagado" | "rechazado";
  /** Llegó para un QR ya cobrado, cancelado o expirado (el QR admite varios pagos). */
  fueraDeTiempo: boolean;
  /** Solo el nombre del banco emisor (p. ej. "BBVA"), si se reconoce el código. */
  banco?: string;
}

/** Un corte de caja: cierra el periodo [desde, hasta) con sus totales. */
export interface Corte {
  id: string;
  desde: number;
  hasta: number;
  total: number;
  pagos: number;
  rechazados: number;
}

const MAX_COBROS = 500;

export function totales(pagos: Pago[]) {
  const ok = pagos.filter((p) => p.status === "pagado");
  return {
    total: Math.round(ok.reduce((s, p) => s + p.amount, 0) * 100) / 100,
    pagos: ok.length,
    rechazados: pagos.length - ok.length,
  };
}

function leerJsonl<T>(file: string): T[] {
  if (!existsSync(file)) return [];
  const out: T[] = [];
  for (const linea of readFileSync(file, "utf8").split("\n")) {
    if (!linea.trim()) continue;
    try {
      out.push(JSON.parse(linea));
    } catch {
      /* renglón dañado (p. ej. apagón a media escritura): se omite */
    }
  }
  return out;
}

/**
 * Estado en memoria (un solo proceso). Los pagos y los cortes se guardan sin límite en
 * archivos JSONL a los que solo se agregan renglones. A propósito NO guardamos metadata
 * del pagador (CLABE, cuenta, clave de rastreo); del banco solo el nombre.
 */
export class Store {
  private cobros = new Map<string, Cobro>();
  /** Del más reciente al más antiguo. */
  private pagos: Pago[] = [];
  private ids = new Set<string>();
  private cortes: Corte[] = [];
  private archivoPagos: string | null;
  private archivoCortes: string | null;

  constructor(dataDir: string | null) {
    this.archivoPagos = dataDir ? join(dataDir, "pagos.jsonl") : null;
    this.archivoCortes = dataDir ? join(dataDir, "cortes.jsonl") : null;
    if (!dataDir) return;
    mkdirSync(dataDir, { recursive: true });

    // Migración: la versión anterior guardaba un arreglo en pagos.json
    const viejo = join(dataDir, "pagos.json");
    if (existsSync(viejo) && !existsSync(this.archivoPagos!)) {
      try {
        const arr = JSON.parse(readFileSync(viejo, "utf8")) as Pago[];
        const lineas = [...arr].reverse().map((p) => JSON.stringify(p)).join("\n");
        if (lineas) appendFileSync(this.archivoPagos!, lineas + "\n");
        renameSync(viejo, `${viejo}.migrado`);
      } catch {
        /* archivo dañado: se empieza de cero */
      }
    }

    for (const p of leerJsonl<Pago>(this.archivoPagos!)) {
      if (typeof p?.paidAt !== "number" || this.ids.has(p.transactionId)) continue;
      this.ids.add(p.transactionId);
      this.pagos.push(p);
    }
    this.pagos.sort((a, b) => b.paidAt - a.paidAt);
    this.cortes = leerJsonl<Corte>(this.archivoCortes!).sort((a, b) => b.hasta - a.hasta);
  }

  addCobro(cobro: Cobro) {
    this.cobros.set(cobro.id, cobro);
    if (this.cobros.size > MAX_COBROS) {
      const oldest = this.cobros.keys().next().value;
      if (oldest !== undefined) this.cobros.delete(oldest);
    }
  }

  getCobro(id: string) {
    return this.cobros.get(id);
  }

  hasPago(transactionId: string) {
    return this.ids.has(transactionId);
  }

  addPago(pago: Pago) {
    if (this.ids.has(pago.transactionId)) return;
    this.ids.add(pago.transactionId);
    // Casi siempre es el más reciente; si llega desordenado se inserta en su lugar.
    const i = this.pagos.findIndex((p) => p.paidAt <= pago.paidAt);
    if (i === -1) this.pagos.push(pago);
    else this.pagos.splice(i, 0, pago);
    if (this.archivoPagos) appendFileSync(this.archivoPagos, JSON.stringify(pago) + "\n");
  }

  listPagos(limit = 30) {
    return this.pagos.slice(0, limit);
  }

  /** Pagos entre dos instantes (ms), del más reciente al más antiguo. */
  historial(desde: number, hasta: number) {
    return this.pagos.filter((p) => p.paidAt >= desde && p.paidAt < hasta);
  }

  /** Inicio del turno abierto: fin del último corte, o el primer pago registrado. */
  inicioTurno(now = Date.now()) {
    return this.cortes[0]?.hasta ?? Math.min(this.pagos.at(-1)?.paidAt ?? now, now);
  }

  /** Cierra el turno abierto y lo guarda como corte. */
  cerrarTurno(now = Date.now()): Corte {
    const desde = this.inicioTurno(now);
    const corte: Corte = { id: randomUUID(), desde, hasta: now, ...totales(this.historial(desde, now)) };
    this.cortes.unshift(corte);
    if (this.archivoCortes) appendFileSync(this.archivoCortes, JSON.stringify(corte) + "\n");
    return corte;
  }

  listCortes(limit = 200) {
    return this.cortes.slice(0, limit);
  }

  /** Marca como expirados los cobros pendientes vencidos y los devuelve. */
  expireDue(now = Date.now()) {
    const expired: Cobro[] = [];
    for (const c of this.cobros.values()) {
      if (c.status === "pendiente" && c.expiresAt <= now) {
        c.status = "expirado";
        expired.push(c);
      }
    }
    return expired;
  }
}
