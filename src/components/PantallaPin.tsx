import { useState } from "react";
import { desbloquearAudio } from "../feedback";
import { Icon } from "../icons";
import { Encabezado } from "./Encabezado";

export const LARGO_PIN = 4;

interface Props {
  titulo: string;
  ruta: string;
  /** Devuelve un mensaje de error, o null si el PIN fue aceptado. */
  onPin: (pin: string) => Promise<string | null>;
  onVolver?: () => void;
}

/** Ingreso de PIN de 4 dígitos con teclado grande. Se envía solo al completar los 4. */
export function PantallaPin({ titulo, ruta, onPin, onVolver }: Props) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const tecla = async (d: string) => {
    desbloquearAudio();
    if (enviando) return;
    setError(null);
    if (d === "⌫") return setPin((p) => p.slice(0, -1));
    const nuevo = (pin + d).slice(0, LARGO_PIN);
    setPin(nuevo);
    if (nuevo.length === LARGO_PIN) {
      setEnviando(true);
      const err = await onPin(nuevo);
      setEnviando(false);
      if (err) {
        setError(err);
        setPin("");
        navigator.vibrate?.(200);
      }
    }
  };

  return (
    <main className="pantalla">
      <Encabezado titulo={titulo} onIcono={onVolver} derecha={ruta} />
      <div className="pantalla-cuerpo entre teclado-cuerpo">
        <section className="tarjeta pin-tarjeta">
          <div className="circulo-acento">
            <Icon name="lock" size={28} />
          </div>
          <div className="pin-titulos">
            <h2 className="t-headline-md">Ingresa tu PIN</h2>
            <span className="chip-acento">
              <Icon name="directionsBus" size={16} />
              <span className="t-label-sm">Solo con la unidad detenida</span>
            </span>
          </div>
          <div className="pin-puntos" aria-label={`${pin.length} de ${LARGO_PIN} dígitos`}>
            {Array.from({ length: LARGO_PIN }, (_, i) => (
              <span key={i} className={i < pin.length ? "lleno" : ""} />
            ))}
          </div>
          {error && <p className="t-label-lg texto-error" role="alert">{error}</p>}
        </section>

        <div className="teclado">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <button key={d} type="button" className="tecla" onClick={() => tecla(d)}>
              {d}
            </button>
          ))}
          <span aria-hidden="true" />
          <button type="button" className="tecla" onClick={() => tecla("0")}>
            0
          </button>
          <button type="button" className="tecla texto-var" aria-label="Borrar dígito" onClick={() => tecla("⌫")}>
            <Icon name="backspace" size={24} />
          </button>
        </div>
      </div>
    </main>
  );
}
