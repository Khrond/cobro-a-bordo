import { ACTIVOS_EN_PANTALLA, MAX_ATAJOS, nombreAtajo, type Atajo, type Tarifa } from "../atajos";
import { money } from "../format";
import { Icon } from "../icons";

interface Props {
  atajos: Atajo[];
  activa: Tarifa | null;
  /** Tras un pago los atajos se ven neutros (siguen funcionando). */
  apagados: boolean;
  onElegir: (a: Atajo) => void;
  onAnadir: () => void;
  onMontoLibre: () => void;
}

/** 3×2: hasta 4 atajos + "Añadir atajo" + "Monto libre". El primero es el predeterminado (★). */
export function CuadriculaAtajos({ atajos, activa, apagados, onElegir, onAnadir, onMontoLibre }: Props) {
  const visibles = atajos.slice(0, ACTIVOS_EN_PANTALLA);
  return (
    <div className={`cuadricula ${apagados ? "apagados" : ""}`}>
      {visibles.map((a, i) => {
        const sel = !apagados && activa?.nombre === nombreAtajo(a) && activa.monto === a.monto;
        return (
          <button key={a.id} type="button" className={`atajo ${sel ? "sel" : ""}`} aria-pressed={sel} onClick={() => onElegir(a)}>
            <span className="atajo-nombre">
              {i === 0 && <Icon name="starFill" size={14} className="estrella" />}
              <span className="t-label-sm">{nombreAtajo(a)}</span>
            </span>
            <span className="t-headline-md tabular atajo-monto">{money(a.monto)}</span>
          </button>
        );
      })}
      {atajos.length < MAX_ATAJOS && (
        <button type="button" className="atajo punteado" onClick={onAnadir}>
          <Icon name="add" size={24} />
          <span className="t-label-sm">Añadir atajo</span>
        </button>
      )}
      <button type="button" className="atajo" onClick={onMontoLibre}>
        <span className="t-label-sm atajo-nombre">Monto libre</span>
        <Icon name="dialpad" size={28} className="atajo-monto" />
      </button>
    </div>
  );
}
