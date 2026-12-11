import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, type AppEvent, type Cobro, type Pago } from "./api";
import { cargarTarifa, concepto, guardarTarifa, MONTO_MAXIMO, total, type Tarifa } from "./atajos";
import { avisarPago, avisarRechazo } from "./feedback";

export type Fase = "sin-cobro" | "cargando" | "listo" | "pagado" | "expirado" | "cancelado" | "error";

const MS_PAGADO = 2000;
const MS_RETIRADO = 2500;
const MS_CANTIDAD = 700;
const MAX_PASAJEROS = 20;

function unirPagos(actuales: Pago[], nuevos: Pago[]) {
  const vistos = new Set<string>();
  return [...nuevos, ...actuales]
    .filter((p) => (vistos.has(p.transactionId) ? false : (vistos.add(p.transactionId), true)))
    .sort((a, b) => b.paidAt - a.paidAt)
    .slice(0, 30);
}

export function useCaja(onSesionPerdida: () => void) {
  const [tarifa, setTarifa] = useState<Tarifa | null>(() => cargarTarifa());
  const [cobro, setCobro] = useState<Cobro | null>(null);
  const [fase, setFase] = useState<Fase>("sin-cobro");
  const [error, setError] = useState<string | null>(null);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [conectado, setConectado] = useState(false);

  // Refs para leer el estado actual desde callbacks de SSE/timers.
  const cobroRef = useRef<Cobro | null>(null);
  const faseRef = useRef<Fase>("sin-cobro");
  const tarifaRef = useRef<Tarifa | null>(tarifa);
  const solicitud = useRef(0);
  const timerSiguiente = useRef<number | undefined>(undefined);
  const timerCantidad = useRef<number | undefined>(undefined);
  const sesionPerdida = useRef(onSesionPerdida);
  sesionPerdida.current = onSesionPerdida;

  const cambiarFase = (f: Fase) => {
    faseRef.current = f;
    setFase(f);
  };
  const cambiarCobro = (c: Cobro | null) => {
    cobroRef.current = c;
    setCobro(c);
  };

  const manejarError = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      sesionPerdida.current();
      return;
    }
    setError(err instanceof Error ? err.message : "Error inesperado");
    cambiarFase("error");
  }, []);

  const cobrar = useCallback(
    async (t: Tarifa) => {
      window.clearTimeout(timerSiguiente.current);
      window.clearTimeout(timerCantidad.current);
      const anterior = cobroRef.current;
      if (anterior && faseRef.current === "listo") {
        // El QR anterior sigue siendo pagable en CoDi; lo marcamos cancelado para identificar pagos tardíos.
        void api.cancelar(anterior.id).catch(() => {});
      }
      tarifaRef.current = t;
      setTarifa(t);
      guardarTarifa(t);
      setError(null);
      cambiarCobro(null);
      cambiarFase("cargando");
      const mia = ++solicitud.current;
      try {
        const nuevo = await api.crearCobro(total(t), concepto(t));
        if (mia !== solicitud.current) return; // llegó otra tarifa mientras tanto
        cambiarCobro(nuevo);
        cambiarFase("listo");
      } catch (err) {
        if (mia === solicitud.current) manejarError(err);
      }
    },
    [manejarError],
  );

  const reintentar = useCallback(() => {
    if (tarifaRef.current) void cobrar(tarifaRef.current);
  }, [cobrar]);

  const marcarPagado = useCallback(
    (c: Cobro, forzar = false) => {
      // Solo el QR en pantalla y solo si estaba vigente (o recién expirado: pagó a tiempo y el aviso llegó tarde).
      // Un pago a un QR cancelado se registra en "recientes" pero no cambia la pantalla.
      if (cobroRef.current?.id !== c.id) return false;
      if (!forzar && faseRef.current !== "listo" && faseRef.current !== "expirado") return false;
      cambiarCobro(c);
      cambiarFase("pagado");
      avisarPago();
      window.clearTimeout(timerSiguiente.current);
      timerSiguiente.current = window.setTimeout(() => {
        // El siguiente pasajero normalmente paga solo: misma tarifa, cantidad 1.
        if (faseRef.current === "pagado" && tarifaRef.current) void cobrar({ ...tarifaRef.current, cantidad: 1 });
      }, MS_PAGADO);
      return true;
    },
    [cobrar],
  );

  const cancelar = useCallback(async () => {
    const actual = cobroRef.current;
    window.clearTimeout(timerSiguiente.current);
    solicitud.current++;
    if (!actual || faseRef.current !== "listo") {
      // Nada pagable en pantalla (expirado, error, cargando): directo a "sin cobro".
      window.clearTimeout(timerCantidad.current);
      cambiarCobro(null);
      tarifaRef.current = null;
      setTarifa(null);
      cambiarFase("sin-cobro");
      return;
    }
    cambiarFase("cancelado");
    // "QR retirado" unos segundos y luego pantalla sin cobro.
    timerSiguiente.current = window.setTimeout(() => {
      if (faseRef.current !== "cancelado") return;
      cambiarCobro(null);
      tarifaRef.current = null;
      setTarifa(null);
      cambiarFase("sin-cobro");
    }, MS_RETIRADO);
    try {
      const c = await api.cancelar(actual.id);
      // Si el pago ganó la carrera a "Cancelar", el servidor lo dice y mostramos Pagado.
      if (c.status === "pagado") marcarPagado(c, true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) sesionPerdida.current();
    }
  }, [marcarPagado]);

  /** −/+ pasajeros: el QR viejo se retira de inmediato (no debe pagarse con el monto anterior) y el nuevo se pide al dejar de tocar. */
  const cambiarCantidad = useCallback(
    (delta: number) => {
      const t = tarifaRef.current;
      if (!t || faseRef.current === "pagado" || faseRef.current === "sin-cobro" || faseRef.current === "cancelado") return;
      const cantidad = Math.min(MAX_PASAJEROS, Math.max(1, t.cantidad + delta));
      if (cantidad === t.cantidad || total({ ...t, cantidad }) > MONTO_MAXIMO) return;
      const nueva = { ...t, cantidad };
      const anterior = cobroRef.current;
      if (anterior && faseRef.current === "listo") void api.cancelar(anterior.id).catch(() => {});
      solicitud.current++;
      tarifaRef.current = nueva;
      setTarifa(nueva);
      cambiarCobro(null);
      cambiarFase("cargando");
      window.clearTimeout(timerCantidad.current);
      timerCantidad.current = window.setTimeout(() => void cobrar(nueva), MS_CANTIDAD);
    },
    [cobrar],
  );

  const onEvento = useCallback(
    (ev: AppEvent) => {
      if (ev.type === "pago") {
        setPagos((p) => unirPagos(p, [ev.pago]));
        const actual = cobroRef.current;
        if (ev.pago.status === "pagado" && ev.cobro && actual && ev.cobro.id === actual.id && marcarPagado(ev.cobro)) {
          // pantalla en verde + aviso
        } else if (ev.pago.status === "rechazado") {
          avisarRechazo();
        } else {
          avisarPago(); // pago a un QR anterior: el dinero llegó igual
        }
        return;
      }
      const actual = cobroRef.current;
      if (actual && ev.cobro.id === actual.id && ev.cobro.status === "expirado" && faseRef.current === "listo") {
        cambiarCobro(ev.cobro);
        cambiarFase("expirado");
      }
    },
    [marcarPagado],
  );

  /** Al (re)conectar: pagos recientes y estado del QR actual, por si se perdió un evento. */
  const sincronizar = useCallback(async () => {
    try {
      const lista = await api.pagos();
      setPagos((p) => unirPagos(p, lista));
      const actual = cobroRef.current;
      if (actual && (faseRef.current === "listo" || faseRef.current === "expirado")) {
        const c = await api.cobro(actual.id);
        if (c.status === "pagado") marcarPagado(c);
        else if (c.status === "expirado" && faseRef.current === "listo") {
          cambiarCobro(c);
          cambiarFase("expirado");
        }
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) sesionPerdida.current();
    }
  }, [marcarPagado]);

  // SSE con reconexión automática del navegador.
  useEffect(() => {
    let es: EventSource | null = null;
    let reintento: number | undefined;
    const abrir = () => {
      es = new EventSource("/api/eventos");
      es.addEventListener("hola", () => {
        setConectado(true);
        void sincronizar();
      });
      es.addEventListener("evento", (e) => {
        try {
          onEvento(JSON.parse((e as MessageEvent).data));
        } catch {
          /* evento malformado */
        }
      });
      es.onerror = () => {
        setConectado(false);
        if (es?.readyState === EventSource.CLOSED) {
          // p. ej. 401 o el servidor se reinició: revisamos la sesión y reabrimos.
          es.close();
          api.sesion().then(
            () => (reintento = window.setTimeout(abrir, 3000)),
            (err) => (err instanceof ApiError && err.status === 401 ? sesionPerdida.current() : (reintento = window.setTimeout(abrir, 3000))),
          );
        }
      };
    };
    abrir();
    return () => {
      window.clearTimeout(reintento);
      es?.close();
    };
  }, [onEvento, sincronizar]);

  // Respaldo: si el SSE está caído y hay QR en pantalla, consultamos cada 3 s.
  useEffect(() => {
    if (conectado || fase !== "listo") return;
    const id = window.setInterval(() => void sincronizar(), 3000);
    return () => window.clearInterval(id);
  }, [conectado, fase, sincronizar]);

  // Expiración local por si no llega el evento.
  useEffect(() => {
    if (fase !== "listo" || !cobro) return;
    const ms = Math.max(0, cobro.expiresAt - Date.now()) + 1500;
    const id = window.setTimeout(() => void sincronizar().then(() => {
      if (faseRef.current === "listo" && cobroRef.current && cobroRef.current.expiresAt <= Date.now()) cambiarFase("expirado");
    }), ms);
    return () => window.clearTimeout(id);
  }, [fase, cobro, sincronizar]);

  // Arranque: QR listo con la última tarifa (o la predeterminada).
  const arrancado = useRef(false);
  const arrancar = useCallback(
    (predeterminada: Tarifa) => {
      if (arrancado.current) return;
      arrancado.current = true;
      void cobrar(tarifaRef.current ?? predeterminada);
    },
    [cobrar],
  );

  useEffect(
    () => () => {
      window.clearTimeout(timerSiguiente.current);
      window.clearTimeout(timerCantidad.current);
    },
    [],
  );

  return { tarifa, cobro, fase, error, pagos, conectado, cobrar, cancelar, reintentar, arrancar, cambiarCantidad };
}
