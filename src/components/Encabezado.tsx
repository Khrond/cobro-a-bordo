import type { ReactNode } from "react";
import { Icon, type IconName } from "../icons";

interface Props {
  titulo: string;
  icono?: IconName;
  etiquetaIcono?: string;
  onIcono?: () => void;
  derecha?: ReactNode;
}

/** Encabezado de pantalla: botón (menú o volver) + título, y una etiqueta a la derecha (la ruta). */
export function Encabezado({ titulo, icono = "arrowBack", etiquetaIcono = "Volver", onIcono, derecha }: Props) {
  return (
    <header className="encabezado">
      <div className="encabezado-izq">
        {onIcono && (
          <button type="button" className="btn-icono" aria-label={etiquetaIcono} onClick={onIcono}>
            <Icon name={icono} />
          </button>
        )}
        <h1 className="t-title-lg">{titulo}</h1>
      </div>
      {derecha && <span className="t-label-lg texto-var">{derecha}</span>}
    </header>
  );
}
