export interface Atajo {
  id: string;
  origen: string;
  /** Opcional: si falta, el atajo se llama solo como el origen ("Viaje local"). */
  destino?: string;
  /** Tarifa por pasajero, en pesos. */
  monto: number;
}

/** Cuántos atajos caben en la cuadrícula de la pantalla de cobro (3x2 = 4 atajos + Añadir + Monto libre). */
export const ACTIVOS_EN_PANTALLA = 4;
export const MAX_ATAJOS = 10;
export const MONTO_MAXIMO = 5000;

const KEY = "cab.atajos.v2";
const KEY_V1 = "cab.atajos.v1";
const KEY_SEL = "cab.tarifa.v2";

export const ATAJOS_INICIALES: Atajo[] = [
  { id: "local", origen: "Viaje local", monto: 5 },
  { id: "stl-tec", origen: "Sta. Lucía", destino: "Tecámac", monto: 13 },
  { id: "base-aero", origen: "Base", destino: "Aeropuerto", monto: 25 },
  { id: "tec-iv", origen: "Tecámac", destino: "Indios Verdes", monto: 18 },
];

export function nombreAtajo(a: Pick<Atajo, "origen" | "destino">) {
  return a.destino ? `${a.origen}–${a.destino}` : a.origen;
}

function valido(a: any): a is Atajo {
  return typeof a?.id === "string" && typeof a?.origen === "string" && a.origen.trim() !== "" &&
    typeof a?.monto === "number" && a.monto > 0 && a.monto <= MONTO_MAXIMO;
}

export function cargarAtajos(): Atajo[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter(valido).slice(0, MAX_ATAJOS);
    }
    // Migración del formato anterior { ruta: "A–B" }
    const v1 = JSON.parse(localStorage.getItem(KEY_V1) ?? "null");
    if (Array.isArray(v1)) {
      const migrados = v1
        .map((a: any) => {
          const [origen, destino] = String(a?.ruta ?? "").split("–");
          return { id: String(a?.id ?? nuevoId()), origen: (origen ?? "").trim(), destino: destino?.trim() || undefined, monto: Number(a?.monto) };
        })
        .filter(valido);
      if (migrados.length) return migrados;
    }
  } catch {
    /* almacenamiento corrupto: valores iniciales */
  }
  return ATAJOS_INICIALES;
}

export function guardarAtajos(atajos: Atajo[]) {
  localStorage.setItem(KEY, JSON.stringify(atajos.slice(0, MAX_ATAJOS)));
}

/** Lo que se está cobrando: una tarifa por pasajero × cantidad de pasajeros. */
export interface Tarifa {
  nombre: string;
  /** Precio por pasajero. */
  monto: number;
  cantidad: number;
}

export function total(t: Tarifa) {
  return Math.round(t.monto * t.cantidad * 100) / 100;
}

export function cargarTarifa(): Tarifa | null {
  try {
    const t = JSON.parse(localStorage.getItem(KEY_SEL) ?? "null");
    if (typeof t?.nombre === "string" && typeof t?.monto === "number" && t.monto > 0) {
      return { nombre: t.nombre, monto: t.monto, cantidad: 1 };
    }
  } catch {
    /* sin tarifa guardada */
  }
  return null;
}

export function guardarTarifa(t: Tarifa) {
  localStorage.setItem(KEY_SEL, JSON.stringify({ nombre: t.nombre, monto: t.monto }));
}

/** Concepto que ve quien paga en su app del banco (pey acepta 40 caracteres). */
export function concepto(t: Tarifa) {
  const extra = t.cantidad > 1 ? ` x${t.cantidad}` : "";
  return `Pasaje ${t.nombre}`.slice(0, 40 - extra.length) + extra;
}

export function nuevoId() {
  return Math.random().toString(36).slice(2, 10);
}
