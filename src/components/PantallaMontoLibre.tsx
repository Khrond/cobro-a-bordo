import { useState } from "react";
import { MONTO_MAXIMO } from "../atajos";
import { money } from "../format";
import { Icon } from "../icons";
import { Encabezado } from "./Encabezado";

const LIMITE_CONFIRMAR = 1000;

interface Props {
  ruta: string;
  onCobrar: (monto: number) => void;
  onVolver: () => void;
}

/** Teclado numérico grande. Los dígitos entran como centavos: 1-3-0-0 → $13.00. */
export function PantallaMontoLibre({ ruta, onCobrar, onVolver }: Props) {
  const [centavos, setCentavos] = useState(0);
  const [confirmando, setConfirmando] = useState(false);
  const monto = centavos / 100;

  const tecla = (d: string) => {
    setConfirmando(false);
    if (d === "⌫") return setCentavos((c) => Math.floor(c / 10));
    const n = d === "00" ? centavos * 100 : centavos * 10 + Number(d);
    if (n / 100 <= MONTO_MAXIMO) setCentavos(n);
  };

  const cobrar = () => {
    if (monto <= 0) return;
    if (monto > LIMITE_CONFIRMAR && !confirmando) return setConfirmando(true);
    onCobrar(monto);
  };

  return (
    <main className="pantalla">
      <Encabezado titulo="Monto libre" onIcono={onVolver} derecha={ruta} />
      <div className="pantalla-cuerpo entre teclado-cuerpo">
        <section className={`tarjeta monto-libre ${confirmando ? "atencion" : ""}`}>
          <output className="t-display grande tabular">{money(monto)}</output>
          {confirmando ? (
            <span className="chip-acento">
              <span className="t-label-sm">Es más de {money(LIMITE_CONFIRMAR)} · toca otra vez para confirmar</span>
            </span>
          ) : (
            <span className="t-body-md texto-var">Escribe el monto en centavos: 1 3 0 0 = $13.00</span>
          )}
        </section>

        <div className="teclado">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0"].map((d) => (
            <button key={d} type="button" className="tecla" onClick={() => tecla(d)}>
              {d}
            </button>
          ))}
          <button type="button" className="tecla texto-var" aria-label="Borrar dígito" onClick={() => tecla("⌫")}>
            <Icon name="backspace" size={24} />
          </button>
        </div>

        <button type="button" className={`btn-pildora ${confirmando ? "acento" : ""}`} disabled={monto <= 0} onClick={cobrar}>
          <Icon name="qrCodeScanner" size={22} />
          <span className="t-title-lg">{confirmando ? `Confirmar ${money(monto)}` : `Cobrar ${money(monto)}`}</span>
        </button>
      </div>
    </main>
  );
}
