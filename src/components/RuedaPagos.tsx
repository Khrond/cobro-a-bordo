import { useEffect, useRef, useState } from "react";
import type { Pago } from "../api";
import { hhmm, money } from "../format";
import { Icon } from "../icons";

/** Texto de un pago: "Pagado: $13.00 · #R4 · BBVA". Nunca datos personales del pagador. */
function etiqueta(p: Pago) {
  const estado = p.status === "rechazado" ? "Rechazado" : "Pagado";
  const partes = [`${estado}: ${money(p.amount)}`, `#${p.code}`];
  if (p.banco) partes.push(p.banco);
  if (p.fueraDeTiempo && p.status === "pagado") partes.push("QR anterior");
  return partes.join(" · ");
}

/**
 * Pagos recientes como "rueda": el enfocado al frente y los vecinos asomando detrás.
 * Desliza (o rueda del mouse) para recorrerlos; doble toque oculta montos (privacidad).
 */
export function RuedaPagos({ pagos }: { pagos: Pago[] }) {
  const [idx, setIdx] = useState(0);
  const [oculto, setOculto] = useState(false);
  const inicioY = useRef<number | null>(null);
  const enfriando = useRef(false);
  const ultimoToque = useRef(0);
  const masNuevo = pagos[0]?.transactionId;

  // Llega un pago nuevo: vuelve al frente.
  useEffect(() => setIdx(0), [masNuevo]);
  useEffect(() => {
    if (idx > pagos.length - 1) setIdx(Math.max(0, pagos.length - 1));
  }, [pagos.length, idx]);

  if (pagos.length === 0) {
    return (
      <section className="rueda vacia" aria-label="Pagos recientes">
        <span className="t-body-md texto-var">Aún no hay pagos.</span>
      </section>
    );
  }

  const mover = (d: number) => setIdx((i) => Math.min(pagos.length - 1, Math.max(0, i + d)));
  const reciente = (p: Pago) => Date.now() - p.paidAt < 15_000;

  const asomo = (i: number, pos: number) => {
    const p = pagos[i];
    if (!p) return null;
    const dist = Math.abs(pos);
    return (
      <button
        key={p.transactionId}
        type="button"
        className={`rueda-asomo ${pos < 0 ? "arriba" : "abajo"} d${dist} ${p.status}`}
        onClick={() => setIdx(i)}
      >
        <span className="t-label-sm">
          {etiqueta(p)} · {hhmm(p.paidAt)}
        </span>
      </button>
    );
  };

  const c = pagos[idx]!;
  return (
    <section
      className={`rueda ${oculto ? "oculto" : ""}`}
      aria-label="Pagos recientes"
      onWheel={(e) => {
        if (enfriando.current || Math.abs(e.deltaY) < 8) return;
        mover(e.deltaY > 0 ? 1 : -1);
        enfriando.current = true;
        window.setTimeout(() => (enfriando.current = false), 160);
      }}
      onTouchStart={(e) => (inicioY.current = e.touches[0]?.clientY ?? null)}
      onTouchEnd={(e) => {
        const y0 = inicioY.current;
        const y1 = e.changedTouches[0]?.clientY;
        inicioY.current = null;
        if (y0 != null && y1 != null && Math.abs(y1 - y0) > 20) {
          mover(y1 < y0 ? 1 : -1);
          return;
        }
        const ahora = Date.now();
        if (ahora - ultimoToque.current < 350) {
          setOculto((o) => !o);
          ultimoToque.current = 0;
        } else ultimoToque.current = ahora;
      }}
      onDoubleClick={() => setOculto((o) => !o)}
    >
      {asomo(idx - 2, -2)}
      {asomo(idx - 1, -1)}
      <div className={`rueda-frente ${c.status} ${idx === 0 && reciente(c) && c.status === "pagado" ? "nuevo" : ""}`} aria-live="polite">
        <span className="rueda-texto">
          <Icon name={c.status === "rechazado" ? "cancel" : "checkCircle"} size={18} className="rueda-icono" />
          <span className="t-title-md">{etiqueta(c)}</span>
        </span>
        <span className="t-body-md">{hhmm(c.paidAt)}</span>
      </div>
      {asomo(idx + 1, 1)}
      {asomo(idx + 2, 2)}
    </section>
  );
}
