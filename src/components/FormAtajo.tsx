import { useState } from "react";
import { MONTO_MAXIMO, nuevoId, type Atajo } from "../atajos";
import { money } from "../format";
import { Icon } from "../icons";
import { Encabezado } from "./Encabezado";

interface Props {
  ruta: string;
  atajo?: Atajo;
  onGuardar: (a: Atajo) => void;
  onEliminar?: (a: Atajo) => void;
  onVolver: () => void;
}

export function FormAtajo({ ruta, atajo, onGuardar, onEliminar, onVolver }: Props) {
  const [origen, setOrigen] = useState(atajo?.origen ?? "");
  const [destino, setDestino] = useState(atajo?.destino ?? "");
  const [monto, setMonto] = useState(atajo ? atajo.monto.toFixed(2) : "");
  const [intento, setIntento] = useState(false);

  const n = Math.round(Number(monto) * 100) / 100;
  const montoOk = monto !== "" && Number.isFinite(n) && n > 0 && n <= MONTO_MAXIMO;
  const origenOk = origen.trim().length > 0;

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    setIntento(true);
    if (!montoOk || !origenOk) return;
    onGuardar({ id: atajo?.id ?? nuevoId(), origen: origen.trim(), destino: destino.trim() || undefined, monto: n });
  };

  return (
    <main className="pantalla">
      <Encabezado titulo={atajo ? "Editar atajo" : "Añadir atajo"} onIcono={onVolver} derecha={ruta} />
      <form className="pantalla-cuerpo entre" onSubmit={guardar} noValidate>
        <div className="campos">
          <label className="campo">
            <span className="t-label-lg">Origen</span>
            <input value={origen} maxLength={18} placeholder="Ej. Base, Centro, Sta. Lucía" onChange={(e) => setOrigen(e.target.value)} aria-invalid={intento && !origenOk} />
          </label>
          <label className="campo">
            <span className="t-label-lg">Destino (opcional)</span>
            <input value={destino} maxLength={18} placeholder="Ej. Aeropuerto, Tecámac" onChange={(e) => setDestino(e.target.value)} />
          </label>
          <label className="campo">
            <span className="t-label-lg">Monto</span>
            <span className="campo-monto">
              <span className="t-headline-md texto-primario">$</span>
              <input
                inputMode="decimal"
                className="t-headline-md tabular"
                value={monto}
                placeholder="0.00"
                onChange={(e) => setMonto(e.target.value.replace(/[^0-9.]/g, ""))}
                onBlur={() => montoOk && setMonto(n.toFixed(2))}
                aria-invalid={intento && !montoOk}
              />
            </span>
          </label>
          {intento && (!origenOk || !montoOk) && (
            <p className="t-label-lg texto-error" role="alert">
              {!origenOk ? "Escribe el origen o un nombre." : `El monto va de $0.01 a ${money(MONTO_MAXIMO)}.`}
            </p>
          )}
        </div>

        <div className="acciones">
          {atajo && onEliminar && (
            <button type="button" className="btn-tonal error ancho" onClick={() => onEliminar(atajo)}>
              <Icon name="del" />
              <span className="t-title-md">Eliminar</span>
            </button>
          )}
          <button type="submit" className="btn-pildora">
            <Icon name="check" size={22} />
            <span className="t-title-lg">Guardar</span>
          </button>
        </div>
      </form>
    </main>
  );
}
