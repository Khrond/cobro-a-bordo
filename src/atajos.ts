export interface Atajo {
  id: string;
  /** "Origen–Destino" o una etiqueta corta. */
  ruta: string;
  monto: number;
}

const KEY = "cab.atajos.v1";
const KEY_SEL = "cab.tarifa.v1";

export const ATAJOS_INICIALES: Atajo[] = [
  { id: "local", ruta: "Viaje local", monto: 5 },
  { id: "stl-tec", ruta: "Sta Lucía–Tecámac", monto: 13 },
  { id: "base-aero", ruta: "Base–Aeropuerto", monto: 25 },
];

export function cargarAtajos(): Atajo[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return ATAJOS_INICIALES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return ATAJOS_INICIALES;
    return parsed.filter(
      (a): a is Atajo =>
        typeof a?.id === "string" && typeof a?.ruta === "string" && typeof a?.monto === "number" && a.monto > 0,
    );
  } catch {
    return ATAJOS_INICIALES;
  }
}

export function guardarAtajos(atajos: Atajo[]) {
  localStorage.setItem(KEY, JSON.stringify(atajos));
}

/** Tarifa activa (para regenerar el siguiente QR igual tras un pago). */
export interface Tarifa {
  ruta: string;
  monto: number;
}

export function cargarTarifa(): Tarifa | null {
  try {
    const t = JSON.parse(localStorage.getItem(KEY_SEL) ?? "null");
    return typeof t?.ruta === "string" && typeof t?.monto === "number" ? t : null;
  } catch {
    return null;
  }
}

export function guardarTarifa(t: Tarifa) {
  localStorage.setItem(KEY_SEL, JSON.stringify(t));
}

/** Concepto que ve quien paga en su app del banco (pey acepta 40 caracteres). */
export function concepto(t: Tarifa) {
  return `Pasaje ${t.ruta}`.slice(0, 40);
}

export function nuevoId() {
  return Math.random().toString(36).slice(2, 10);
}
