import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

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

const MAX_PAGOS = 100;
const MAX_COBROS = 500;

/**
 * Estado en memoria (un solo proceso) + pagos recientes en un JSON para
 * sobrevivir reinicios. A propósito NO guardamos metadata del pagador
 * (CLABE, banco, clave de rastreo): ver aviso de privacidad.
 */
export class Store {
  private cobros = new Map<string, Cobro>();
  private pagos: Pago[] = [];
  private file: string | null;

  constructor(dataDir: string | null) {
    this.file = dataDir ? join(dataDir, "pagos.json") : null;
    if (dataDir) mkdirSync(dataDir, { recursive: true });
    if (this.file) {
      try {
        const parsed = JSON.parse(readFileSync(this.file, "utf8"));
        if (Array.isArray(parsed)) this.pagos = parsed.slice(0, MAX_PAGOS);
      } catch {
        /* primer arranque */
      }
    }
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
    return this.pagos.some((p) => p.transactionId === transactionId);
  }

  addPago(pago: Pago) {
    this.pagos.unshift(pago);
    this.pagos.length = Math.min(this.pagos.length, MAX_PAGOS);
    this.persist();
  }

  listPagos(limit = 30) {
    return this.pagos.slice(0, limit);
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

  private persist() {
    if (!this.file) return;
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.pagos));
    renameSync(tmp, this.file);
  }
}
