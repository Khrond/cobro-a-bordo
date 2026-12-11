import type { Atajo, Tarifa } from "../atajos";
import { money } from "../format";

interface Props {
  atajos: Atajo[];
  activa: Tarifa | null;
  onElegir: (t: Tarifa) => void;
  onMontoLibre: () => void;
  onEditar: () => void;
}

export function Tarifas({ atajos, activa, onElegir, onMontoLibre, onEditar }: Props) {
  return (
    <section className="tarifas">
      <div className="tarifas-grid">
        {atajos.map((a) => {
          const sel = activa?.ruta === a.ruta && activa.monto === a.monto;
          return (
            <button
              key={a.id}
              className={`tarifa ${sel ? "activa" : ""}`}
              aria-pressed={sel}
              onClick={() => onElegir({ ruta: a.ruta, monto: a.monto })}
            >
              <span className="tarifa-ruta">{a.ruta}</span>
              <span className="tarifa-monto">{money(a.monto)}</span>
            </button>
          );
        })}
        <button className="tarifa libre" onClick={onMontoLibre}>
          <span className="tarifa-ruta">Monto libre</span>
          <span className="tarifa-monto">123</span>
        </button>
      </div>
      <button className="btn-texto editar-atajos" onClick={onEditar}>Editar atajos</button>
    </section>
  );
}
