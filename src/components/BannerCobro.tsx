import type { Tarifa } from "../atajos";
import { total } from "../atajos";
import { money } from "../format";
import type { Fase } from "../useCaja";

interface Props {
  fase: Fase;
  tarifa: Tarifa | null;
  onCantidad: (delta: number) => void;
}

/** Tarjeta superior: −  monto total / tarifa × pasajeros  + */
export function BannerCobro({ fase, tarifa, onCantidad }: Props) {
  const sinCobro = fase === "sin-cobro" || !tarifa;
  const pagado = fase === "pagado";
  const activo = !sinCobro && !pagado && fase !== "cancelado";

  const estado = sinCobro ? "vacio" : pagado ? "pagado" : activo ? "activo" : "inactivo";

  return (
    <div className={`banner banner-${estado}`} role="region" aria-label="Cobro actual" aria-live="polite">
      <button
        type="button"
        className="stepper"
        aria-label="Restar pasajero"
        disabled={!activo || (tarifa?.cantidad ?? 1) <= 1}
        onClick={() => onCantidad(-1)}
      >
        <span className="t-headline-md">−</span>
      </button>

      <div className="banner-centro">
        {pagado ? (
          <span className="t-title-md texto-exito">Generando nuevo cobro…</span>
        ) : sinCobro ? (
          <>
            <span className="t-display monto texto-var">{money(0)}</span>
            <span className="t-body-md texto-var">Sin cobro activo</span>
          </>
        ) : (
          <>
            <span className="t-display monto">{money(total(tarifa))}</span>
            <span className="t-body-md texto-var">
              Tarifa: {money(tarifa.monto)} c/u × {tarifa.cantidad}
            </span>
          </>
        )}
      </div>

      <button type="button" className="stepper" aria-label="Sumar pasajero" disabled={!activo} onClick={() => onCantidad(1)}>
        <span className="t-headline-md">+</span>
      </button>
    </div>
  );
}
