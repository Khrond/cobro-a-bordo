import { useState } from "react";
import { money } from "../format";

const LIMITE_CONFIRMAR = 1000;
const MAXIMO = 5000;

interface Props {
  onCobrar: (monto: number) => void;
  onCerrar: () => void;
}

/** Teclado numérico grande. Los dígitos entran como centavos: 1-3-0-0 → $13.00. */
export function Teclado({ onCobrar, onCerrar }: Props) {
  const [centavos, setCentavos] = useState(0);
  const [confirmando, setConfirmando] = useState(false);
  const monto = centavos / 100;

  const tecla = (d: string) => {
    setConfirmando(false);
    if (d === "⌫") return setCentavos((c) => Math.floor(c / 10));
    const n = centavos * (d === "00" ? 100 : 10) + (d === "00" ? 0 : Number(d));
    if (n / 100 <= MAXIMO) setCentavos(n);
  };

  const cobrar = () => {
    if (monto <= 0) return;
    if (monto > LIMITE_CONFIRMAR && !confirmando) return setConfirmando(true);
    onCobrar(monto);
  };

  return (
    <div className="hoja" role="dialog" aria-modal="true" aria-label="Monto libre">
      <div className="hoja-cabeza">
        <h2>Monto libre</h2>
        <button className="btn-texto" onClick={onCerrar}>Cerrar</button>
      </div>
      <output className={`teclado-monto ${confirmando ? "atencion" : ""}`}>{money(monto)}</output>
      {confirmando && (
        <p className="aviso-atencion">Es más de {money(LIMITE_CONFIRMAR)}. Toca otra vez para confirmar.</p>
      )}
      <div className="teclado">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "⌫"].map((d) => (
          <button key={d} onClick={() => tecla(d)} aria-label={d === "⌫" ? "Borrar" : d}>
            {d}
          </button>
        ))}
      </div>
      <button className={`btn-grande ${confirmando ? "atencion" : "primario"}`} disabled={monto <= 0} onClick={cobrar}>
        {confirmando ? `Confirmar ${money(monto)}` : `Cobrar ${money(monto)}`}
      </button>
    </div>
  );
}
