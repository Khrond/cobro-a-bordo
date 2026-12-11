import { useRef, useState } from "react";
import { ACTIVOS_EN_PANTALLA, MAX_ATAJOS, nombreAtajo, type Atajo } from "../atajos";
import { money } from "../format";
import { Icon } from "../icons";
import { Encabezado } from "./Encabezado";

interface Props {
  ruta: string;
  atajos: Atajo[];
  onOrdenar: (a: Atajo[]) => void;
  onEditar: (a: Atajo) => void;
  onAnadir: () => void;
  onVolver: () => void;
}

/**
 * Mis atajos: los primeros 4 se muestran en la pantalla de cobro; el resto queda guardado.
 * Se reordenan arrastrando desde la agarradera (también con el dedo).
 */
export function PantallaAtajos({ ruta, atajos, onOrdenar, onEditar, onAnadir, onVolver }: Props) {
  const [arrastrando, setArrastrando] = useState<string | null>(null);
  const lista = useRef<HTMLDivElement>(null);
  const orden = useRef(atajos);
  orden.current = atajos;

  const inicio = (id: string, e: React.PointerEvent) => {
    e.preventDefault();
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    } catch {
      /* sin captura: el arrastre sigue funcionando mientras el dedo esté sobre la lista */
    }
    setArrastrando(id);
  };

  const mover = (e: React.PointerEvent) => {
    if (!arrastrando || !lista.current) return;
    const filas = [...lista.current.querySelectorAll<HTMLElement>("[data-atajo]")];
    const destino = filas.findIndex((f) => {
      const r = f.getBoundingClientRect();
      return e.clientY >= r.top && e.clientY <= r.bottom;
    });
    const actual = orden.current.findIndex((a) => a.id === arrastrando);
    if (destino < 0 || destino === actual) return;
    const nueva = [...orden.current];
    const [item] = nueva.splice(actual, 1);
    nueva.splice(destino, 0, item!);
    onOrdenar(nueva);
  };

  const fila = (a: Atajo, activo: boolean) => (
    <div key={a.id} data-atajo={a.id} className={`fila-atajo ${activo ? "" : "inactivo"} ${arrastrando === a.id ? "arrastrando" : ""}`}>
      <div className="fila-izq">
        <span
          className="agarradera"
          role="button"
          aria-label={`Mover ${nombreAtajo(a)}`}
          onPointerDown={(e) => inicio(a.id, e)}
          onPointerMove={mover}
          onPointerUp={() => setArrastrando(null)}
          onPointerCancel={() => setArrastrando(null)}
        >
          <Icon name="dragIndicator" />
        </span>
        <span className="t-title-md recorte">{nombreAtajo(a)}</span>
      </div>
      <div className="fila-der">
        <span className="t-headline-md tabular fila-monto">{money(a.monto)}</span>
        <button type="button" className={`btn-icono chico ${activo ? "tonal" : ""}`} aria-label={`Editar ${nombreAtajo(a)}`} onClick={() => onEditar(a)}>
          <Icon name="edit" size={18} />
        </button>
      </div>
    </div>
  );

  const activos = atajos.slice(0, ACTIVOS_EN_PANTALLA);
  const guardados = atajos.slice(ACTIVOS_EN_PANTALLA);

  return (
    <main className="pantalla">
      <Encabezado titulo="Mis atajos" onIcono={onVolver} derecha={ruta} />
      <div className="pantalla-cuerpo" ref={lista}>
        <section className="grupo" aria-label="Atajos activos">
          <div className="grupo-cabeza">
            <span className="t-label-sm texto-primario">Activos en pantalla ({activos.length}/{ACTIVOS_EN_PANTALLA})</span>
            <span className="t-label-sm texto-var">Arrastra para ordenar · ★ = predeterminado</span>
          </div>
          {activos.map((a) => fila(a, true))}
        </section>

        {guardados.length > 0 && (
          <section className="grupo" aria-label="Atajos guardados">
            <div className="grupo-cabeza">
              <span className="t-label-sm texto-var">Guardados ({atajos.length}/{MAX_ATAJOS} · máx. {MAX_ATAJOS})</span>
              <span className="t-label-sm texto-var">Arrastra arriba para activar</span>
            </div>
            {guardados.map((a) => fila(a, false))}
          </section>
        )}

        {atajos.length < MAX_ATAJOS && (
          <button type="button" className="btn-punteado" onClick={onAnadir}>
            <Icon name="add" size={22} />
            <span className="t-title-md">Añadir atajo ({atajos.length}/{MAX_ATAJOS})</span>
          </button>
        )}
      </div>
    </main>
  );
}
