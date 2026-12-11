export type CobroStatus = "pendiente" | "pagado" | "expirado" | "cancelado";

export interface Cobro {
  id: string;
  qrString: string;
  amount: number;
  concept: string;
  status: CobroStatus;
  createdAt: number;
  expiresAt: number;
  paidAt?: number;
  code?: string;
}

export interface Pago {
  transactionId: string;
  code: string;
  cobroId: string | null;
  amount: number;
  concept: string;
  paidAt: number;
  status: "pagado" | "rechazado";
  fueraDeTiempo: boolean;
  banco?: string;
}

export interface Corte {
  id: string;
  desde: number;
  hasta: number;
  total: number;
  pagos: number;
  rechazados: number;
}

export interface EstadoCortes {
  turno: { desde: number; total: number; pagos: number; rechazados: number };
  cortes: Corte[];
}

export type AppEvent =
  | { type: "pago"; pago: Pago; cobro: Cobro | null }
  | { type: "cobro"; cobro: Cobro };

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      credentials: "same-origin",
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
  } catch {
    throw new ApiError("Sin conexión", 0);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body?.error ?? `Error ${res.status}`, res.status);
  return body as T;
}

export const api = {
  sesion: () => call<{ ok: true }>("/api/sesion"),
  entrar: (pin: string) => call<{ ok: true }>("/api/sesion", { method: "POST", body: JSON.stringify({ pin }) }),
  salir: () => call<{ ok: true }>("/api/sesion", { method: "DELETE" }),
  crearCobro: (amount: number, concept: string) =>
    call<Cobro>("/api/cobros", { method: "POST", body: JSON.stringify({ amount, concept }) }),
  cobro: (id: string) => call<Cobro>(`/api/cobros/${encodeURIComponent(id)}`),
  cancelar: (id: string) => call<Cobro>(`/api/cobros/${encodeURIComponent(id)}/cancelar`, { method: "POST" }),
  pagos: () => call<Pago[]>("/api/pagos"),
  cortes: () => call<EstadoCortes>("/api/cortes"),
  cerrarTurno: () => call<Corte>("/api/cortes", { method: "POST" }),
  historial: (desde: number, hasta: number) => call<Pago[]>(`/api/pagos/historial?desde=${desde}&hasta=${hasta}`),
};
