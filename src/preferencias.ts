import { useEffect, useState } from "react";

/** "auto": sigue el modo del teléfono (día/noche). "noche": siempre oscuro. */
export type ModoNoche = "auto" | "noche";

const KEY_MODO = "cab.modo-noche.v1";
const KEY_RUTA = "cab.ruta.v1";
export const RUTA_INICIAL = "Ruta 2";

export function cargarModo(): ModoNoche {
  return localStorage.getItem(KEY_MODO) === "noche" ? "noche" : "auto";
}

export function cargarRuta(): string {
  return localStorage.getItem(KEY_RUTA)?.trim() || RUTA_INICIAL;
}

export function guardarRuta(ruta: string) {
  localStorage.setItem(KEY_RUTA, ruta.trim().slice(0, 24) || RUTA_INICIAL);
}

/** Aplica el tema a <html data-tema> y a la barra del sistema; se recalcula si el teléfono cambia de modo. */
export function useTema() {
  const [modo, setModo] = useState<ModoNoche>(cargarModo);

  useEffect(() => {
    localStorage.setItem(KEY_MODO, modo);
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const aplicar = () => {
      const tema = modo === "noche" || !media.matches ? "noche" : "dia";
      document.documentElement.dataset.tema = tema;
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", tema === "noche" ? "#0F1720" : "#F8F9FF"));
    };
    aplicar();
    media.addEventListener("change", aplicar);
    return () => media.removeEventListener("change", aplicar);
  }, [modo]);

  return [modo, setModo] as const;
}
