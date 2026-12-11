import { useState } from "react";
import { ATAJOS_INICIALES, nuevoId, type Atajo } from "../atajos";

interface Props {
  atajos: Atajo[];
  onGuardar: (a: Atajo[]) => void;
  onCerrar: () => void;
}

interface Fila {
  id: string;
  ruta: string;
  monto: string;
}

const MAX_ATAJOS = 7;

export function EditorAtajos({ atajos, onGuardar, onCerrar }: Props) {
  const [filas, setFilas] = useState<Fila[]>(atajos.map((a) => ({ id: a.id, ruta: a.ruta, monto: String(a.monto) })));

  const cambiar = (id: string, campo: "ruta" | "monto", valor: string) =>
    setFilas((fs) => fs.map((f) => (f.id === id ? { ...f, [campo]: valor } : f)));

  const validas = filas
    .map((f) => ({ id: f.id, ruta: f.ruta.trim().slice(0, 30), monto: Math.round(Number(f.monto) * 100) / 100 }))
    .filter((a) => a.ruta && Number.isFinite(a.monto) && a.monto > 0 && a.monto <= 5000);
  const hayInvalidas = validas.length !== filas.length;

  return (
    <div className="hoja" role="dialog" aria-modal="true" aria-label="Editar atajos">
      <div className="hoja-cabeza">
        <h2>Atajos</h2>
        <button className="btn-texto" onClick={onCerrar}>Cerrar</button>
      </div>
      <p className="nota">Origen–destino y monto. Se guardan en este teléfono.</p>
      <ul className="editor-lista">
        {filas.map((f) => (
          <li key={f.id}>
            <input
              aria-label="Origen–destino"
              placeholder="Origen–Destino"
              value={f.ruta}
              maxLength={30}
              onChange={(e) => cambiar(f.id, "ruta", e.target.value)}
            />
            <div className="campo-monto">
              <span>$</span>
              <input
                aria-label="Monto"
                inputMode="decimal"
                value={f.monto}
                onChange={(e) => cambiar(f.id, "monto", e.target.value.replace(/[^0-9.]/g, ""))}
              />
            </div>
            <button
              className="btn-quitar"
              aria-label={`Quitar ${f.ruta}`}
              onClick={() => setFilas((fs) => fs.filter((x) => x.id !== f.id))}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
      {filas.length < MAX_ATAJOS && (
        <button className="btn-secundario" onClick={() => setFilas((fs) => [...fs, { id: nuevoId(), ruta: "", monto: "" }])}>
          + Añadir atajo
        </button>
      )}
      {hayInvalidas && <p className="aviso-atencion">Completa la ruta y un monto entre $0.01 y $5,000.00.</p>}
      <div className="hoja-acciones">
        <button className="btn-texto" onClick={() => setFilas(ATAJOS_INICIALES.map((a) => ({ ...a, monto: String(a.monto) })))}>
          Restaurar
        </button>
        <button className="btn-grande primario" disabled={hayInvalidas || validas.length === 0} onClick={() => onGuardar(validas)}>
          Guardar
        </button>
      </div>
    </div>
  );
}
