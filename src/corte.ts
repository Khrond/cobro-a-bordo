import type { Pago } from "./api";
import { hhmm, money } from "./format";

export type Periodo = "turno" | "hoy" | "semana";

const MS_DIA = 86_400_000;

function inicioDelDia(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Rango [desde, hasta) en la zona horaria del teléfono. El turno lo define el servidor (último corte). */
export function rango(p: Periodo, inicioTurno: number, ahora = Date.now()): { desde: number; hasta: number } {
  const hoy = inicioDelDia(new Date(ahora));
  switch (p) {
    case "turno":
      return { desde: inicioTurno, hasta: ahora + 60_000 };
    case "hoy":
      return { desde: hoy, hasta: ahora + 60_000 };
    case "semana":
      return { desde: inicioDelDia(new Date(hoy - 6 * MS_DIA)), hasta: ahora + 60_000 };
  }
}

/** Quita "Pasaje " y " x3" del concepto para agrupar por tarifa. */
export function tarifaDe(p: Pago) {
  return p.concept.replace(/^Pasaje\s+/i, "").replace(/\s+x\d+$/i, "").trim() || "Sin concepto";
}

export interface Resumen {
  total: number;
  pagos: number;
  promedio: number;
  rechazados: number;
  porTarifa: { tarifa: string; pagos: number; total: number }[];
}

export function resumir(pagos: Pago[]): Resumen {
  const ok = pagos.filter((p) => p.status === "pagado");
  const total = Math.round(ok.reduce((s, p) => s + p.amount, 0) * 100) / 100;
  const mapa = new Map<string, { tarifa: string; pagos: number; total: number }>();
  for (const p of ok) {
    const t = tarifaDe(p);
    const g = mapa.get(t) ?? { tarifa: t, pagos: 0, total: 0 };
    g.pagos++;
    g.total = Math.round((g.total + p.amount) * 100) / 100;
    mapa.set(t, g);
  }
  return {
    total,
    pagos: ok.length,
    promedio: ok.length ? Math.round((total / ok.length) * 100) / 100 : 0,
    rechazados: pagos.length - ok.length,
    porTarifa: [...mapa.values()].sort((a, b) => b.total - a.total),
  };
}

const fechaLarga = new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric", month: "short" });

export function etiquetaRango(desde: number, hasta: number) {
  const fin = Math.min(hasta, Date.now());
  const mismoDia = new Date(desde).toDateString() === new Date(fin).toDateString();
  return mismoDia
    ? `${fechaLarga.format(desde)} · ${hhmm(desde)}–${hhmm(fin)}`
    : `${fechaLarga.format(desde)} ${hhmm(desde)} – ${fechaLarga.format(fin)} ${hhmm(fin)}`;
}

/** Texto para mandar por WhatsApp al dueño de la unidad. Sin datos del pagador. */
export function textoCorte(ruta: string, desde: number, hasta: number, r: Resumen) {
  const lineas = [
    `Corte de caja · ${ruta}`,
    etiquetaRango(desde, hasta),
    "",
    `Total cobrado: ${money(r.total)}`,
    `Pagos: ${r.pagos}${r.pagos ? ` · Promedio ${money(r.promedio)}` : ""}`,
  ];
  if (r.rechazados) lineas.push(`Rechazados: ${r.rechazados} (no suman)`);
  if (r.porTarifa.length) {
    lineas.push("", "Por tarifa:");
    for (const t of r.porTarifa) lineas.push(`• ${t.tarifa}: ${t.pagos} ${t.pagos === 1 ? "pago" : "pagos"} · ${money(t.total)}`);
  }
  lineas.push("", "Cobro a Bordo · CoDi");
  return lineas.join("\n");
}

function celda(v: string) {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** CSV (con BOM para que Excel respete acentos). */
export function csvCorte(pagos: Pago[]) {
  const fecha = new Intl.DateTimeFormat("es-MX", { year: "numeric", month: "2-digit", day: "2-digit" });
  const filas = [["Fecha", "Hora", "Código", "Estado", "Monto", "Tarifa", "Banco", "QR anterior"]];
  for (const p of [...pagos].sort((a, b) => a.paidAt - b.paidAt)) {
    filas.push([
      fecha.format(p.paidAt),
      hhmm(p.paidAt),
      p.code,
      p.status,
      p.amount.toFixed(2),
      tarifaDe(p),
      p.banco ?? "",
      p.fueraDeTiempo ? "sí" : "no",
    ]);
  }
  return "﻿" + filas.map((f) => f.map(celda).join(",")).join("\r\n");
}
