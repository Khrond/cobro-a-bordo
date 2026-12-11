import { useEffect, useState } from "react";
import QRCode from "qrcode";
import type { Cobro } from "../api";
import type { Tarifa } from "../atajos";
import { money } from "../format";
import type { Fase } from "../useCaja";

interface Props {
  fase: Fase;
  cobro: Cobro | null;
  tarifa: Tarifa | null;
  error: string | null;
  onCancelar: () => void;
  onReintentar: () => void;
}

function useQrSvg(text: string | undefined) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    if (!text) return setSvg(null);
    let vivo = true;
    QRCode.toString(text, { type: "svg", errorCorrectionLevel: "M", margin: 2, color: { dark: "#000000", light: "#ffffff" } })
      .then((s) => vivo && setSvg(s))
      .catch(() => vivo && setSvg(null));
    return () => {
      vivo = false;
    };
  }, [text]);
  return svg;
}

function useRestante(expiresAt: number | undefined, activo: boolean) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!activo) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [activo]);
  if (!expiresAt) return null;
  const s = Math.max(0, Math.round((expiresAt - Date.now()) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function QrPanel({ fase, cobro, tarifa, error, onCancelar, onReintentar }: Props) {
  const svg = useQrSvg(cobro?.qrString);
  const restante = useRestante(cobro?.expiresAt, fase === "listo");
  const monto = cobro?.amount ?? tarifa?.monto;

  return (
    <section className={`qr-panel fase-${fase}`} aria-live="polite" data-cobro={cobro?.id}>
      <div className="monto-fila">
        <div className="monto">{monto !== undefined && fase !== "sin-cobro" ? money(monto) : "—"}</div>
        <div className="ruta">{tarifa?.ruta ?? "Elige una tarifa"}</div>
      </div>

      <div className="qr-marco">
        {fase === "cargando" && <div className="qr-cargando" aria-label="Generando QR"><span /></div>}

        {svg && (fase === "listo" || fase === "pagado" || fase === "expirado" || fase === "cancelado") && (
          <div className="qr-img" dangerouslySetInnerHTML={{ __html: svg }} />
        )}

        {fase === "cancelado" && (
          <svg className="qr-tache" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <line x1="6" y1="6" x2="94" y2="94" />
            <line x1="94" y1="6" x2="6" y2="94" />
          </svg>
        )}

        {fase === "pagado" && (
          <div className="qr-capa pagado" role="status">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            <strong>Pagado</strong>
            {cobro?.code && <span className="codigo">#{cobro.code}</span>}
          </div>
        )}

        {fase === "expirado" && (
          <button className="qr-capa expirado" onClick={onReintentar}>
            <strong>QR expirado</strong>
            <span>Toca para generar otro</span>
          </button>
        )}

        {fase === "sin-cobro" && (
          <div className="qr-capa vacio">
            <strong>Sin cobro</strong>
            <span>Toca una tarifa para generar el QR</span>
          </div>
        )}

        {fase === "error" && (
          <button className="qr-capa error" onClick={onReintentar}>
            <strong>No se generó el QR</strong>
            <span>{error ?? "Intenta de nuevo"}</span>
            <span className="accion">Reintentar</span>
          </button>
        )}
      </div>

      <div className="qr-pie">
        {fase === "listo" && (
          <>
            <span className="estado-pill listo">Listo para pagar · {restante}</span>
            <button className="btn-cancelar" onClick={onCancelar}>Cancelar</button>
          </>
        )}
        {fase === "cancelado" && (
          <>
            <span className="estado-pill cancelado">Cobro cancelado</span>
            <button className="btn-cancelar" onClick={onReintentar}>Nuevo QR</button>
          </>
        )}
        {fase === "cargando" && <span className="estado-pill">Generando QR…</span>}
        {fase === "pagado" && <span className="estado-pill pagado">Siguiente QR en un momento…</span>}
        {(fase === "listo" || fase === "cargando") && <span className="funciona">Funciona con CoDi</span>}
      </div>
    </section>
  );
}
