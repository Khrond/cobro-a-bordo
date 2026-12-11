import { useEffect } from "react";
import { Icon } from "../icons";
import type { Tema } from "../preferencias";

interface Props {
  ruta: string;
  tema: Tema;
  onTema: (t: Tema) => void;
  onAtajos: () => void;
  onCorte: () => void;
  onConfig: () => void;
  onSalir: () => void;
  onCerrar: () => void;
}

export function MenuLateral({ ruta, tema, onTema, onAtajos, onCorte, onConfig, onSalir, onCerrar }: Props) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onCerrar]);

  return (
    <>
      <div className="velo" onClick={onCerrar} />
      <aside className="menu" aria-label="Menú principal">
        <div className="menu-arriba">
          <div className="menu-cabeza">
            <div className="menu-titulo">
              <span className="t-headline-md">Cobro a Bordo · {ruta}</span>
              <span className="t-label-sm texto-primario">Operador en turno</span>
            </div>
            <button type="button" className="btn-icono chico" aria-label="Cerrar menú" onClick={onCerrar}>
              <Icon name="close" />
            </button>
          </div>

          <nav className="menu-lista">
            <button type="button" className="menu-item" onClick={onCorte}>
              <span className="menu-item-izq">
                <Icon name="receiptLong" />
                <span className="t-title-md">Corte de caja</span>
              </span>
              <Icon name="lock" size={18} className="texto-acento" />
            </button>

            <button type="button" className="menu-item tonal" onClick={onAtajos}>
              <span className="menu-item-izq">
                <Icon name="bookmarks" />
                <span className="t-title-md">Mis atajos</span>
              </span>
              <Icon name="chevronRight" size={18} />
            </button>

            <button type="button" className="menu-item" onClick={onConfig}>
              <span className="menu-item-izq">
                <Icon name="settings" className="texto-var" />
                <span className="t-title-md">Configuración</span>
              </span>
              <Icon name="lock" size={18} className="texto-acento" />
            </button>

            <div className="menu-item columna">
              <span className="menu-item-izq">
                <Icon name="darkMode" className="texto-primario" />
                <span className="t-title-md">Tema</span>
              </span>
              <div className="segmentos tres" role="group" aria-label="Tema">
                {(
                  [
                    ["auto", "Automático"],
                    ["claro", "Claro"],
                    ["oscuro", "Oscuro"],
                  ] as const
                ).map(([valor, texto]) => (
                  <button key={valor} type="button" aria-pressed={tema === valor} onClick={() => onTema(valor)}>
                    {texto}
                  </button>
                ))}
              </div>
            </div>
          </nav>
        </div>

        <div className="menu-abajo">
          <div className="menu-enlaces">
            <a className="t-label-sm texto-var" href="/privacidad.html">Aviso de privacidad</a>
            <a className="t-label-sm texto-var" href="https://github.com/Khrond/cobro-a-bordo" target="_blank" rel="noopener noreferrer">Código fuente</a>
          </div>
          <button type="button" className="btn-tonal error ancho" onClick={onSalir}>
            <Icon name="logout" />
            <span className="t-title-md">Salir</span>
          </button>
        </div>
      </aside>
    </>
  );
}
