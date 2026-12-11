import { useEffect, useState } from "react";

/** "auto": sigue el modo del teléfono. "claro" / "oscuro": fijo. */
export type Tema = "auto" | "claro" | "oscuro";

const KEY_TEMA = "cab.tema.v2";
const KEY_MODO_V1 = "cab.modo-noche.v1";
const KEY_RUTA = "cab.ruta.v1";
export const RUTA_INICIAL = "Ruta 2";

export function cargarTema(): Tema {
  const t = localStorage.getItem(KEY_TEMA);
  if (t === "auto" || t === "claro" || t === "oscuro") return t;
  // Versión anterior: "noche" = siempre oscuro
  return localStorage.getItem(KEY_MODO_V1) === "noche" ? "oscuro" : "auto";
}

export function cargarRuta(): string {
  return localStorage.getItem(KEY_RUTA)?.trim() || RUTA_INICIAL;
}

export function guardarRuta(ruta: string) {
  localStorage.setItem(KEY_RUTA, ruta.trim().slice(0, 24) || RUTA_INICIAL);
}

/** Aplica el tema a <html data-tema> y a la barra del sistema; en "auto" sigue los cambios del teléfono. */
export function useTema() {
  const [tema, setTema] = useState<Tema>(cargarTema);

  useEffect(() => {
    localStorage.setItem(KEY_TEMA, tema);
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const aplicar = () => {
      const dia = tema === "claro" || (tema === "auto" && media.matches);
      document.documentElement.dataset.tema = dia ? "dia" : "noche";
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", dia ? "#F8F9FF" : "#0F1720"));
    };
    aplicar();
    media.addEventListener("change", aplicar);
    return () => media.removeEventListener("change", aplicar);
  }, [tema]);

  return [tema, setTema] as const;
}

/** ¿Hay red? (el navegador avisa al perderla o recuperarla). */
export function useEnLinea() {
  const [enLinea, setEnLinea] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setEnLinea(true);
    const off = () => setEnLinea(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return enLinea;
}
