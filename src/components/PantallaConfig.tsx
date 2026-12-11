import { useState } from "react";
import { Icon } from "../icons";
import { Encabezado } from "./Encabezado";

interface Props {
  ruta: string;
  onGuardar: (ruta: string) => void;
  onVolver: () => void;
}

/** Configuración (detrás del PIN): por ahora el nombre de la ruta/unidad que aparece en el encabezado. */
export function PantallaConfig({ ruta, onGuardar, onVolver }: Props) {
  const [nombre, setNombre] = useState(ruta);
  return (
    <main className="pantalla">
      <Encabezado titulo="Configuración" onIcono={onVolver} derecha={ruta} />
      <form
        className="pantalla-cuerpo entre"
        onSubmit={(e) => {
          e.preventDefault();
          onGuardar(nombre);
        }}
      >
        <div className="campos">
          <label className="campo">
            <span className="t-label-lg">Nombre de la ruta o unidad</span>
            <input value={nombre} maxLength={24} placeholder="Ej. Ruta 2, Taxi 114" onChange={(e) => setNombre(e.target.value)} />
          </label>
          <p className="t-body-md texto-var">
            Se muestra arriba en la pantalla de cobro. Los cobros llegan siempre a la cuenta del titular de esta caja.
          </p>
        </div>
        <button type="submit" className="btn-pildora">
          <Icon name="check" size={22} />
          <span className="t-title-lg">Guardar</span>
        </button>
      </form>
    </main>
  );
}
