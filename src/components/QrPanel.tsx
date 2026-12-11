import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import type { Cobro } from "../api";
import { Icon } from "../icons";
import type { Fase } from "../useCaja";

interface Props {
  fase: Fase;
  cobro: Cobro | null;
  error: string | null;
  onRetirar: () => void;
  onReintentar: () => void;
}

type Punto = { x: number; y: number };

function useQrSvg(text: string | undefined) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    if (!text) return setSvg(null);
    let vivo = true;
    QRCode.toString(text, { type: "svg", errorCorrectionLevel: "M", margin: 1, color: { dark: "#000000", light: "#ffffff" } })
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
  if (!expiresAt || !activo) return null;
  const s = Math.max(0, Math.round((expiresAt - Date.now()) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * ¿El trazo es un "rayón"? Recorrido largo respecto al ancho del QR y al menos dos
 * cambios de dirección horizontal: un toque o un desliz accidental no retiran el cobro.
 */
export function esRayon(pts: Punto[]) {
  if (pts.length < 6) return false;
  let largo = 0;
  let giros = 0;
  let dirPrev = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i]!.x - pts[i - 1]!.x;
    const dy = pts[i]!.y - pts[i - 1]!.y;
    largo += Math.hypot(dx, dy);
    if (Math.abs(dx) > 0.8) {
      const dir = Math.sign(dx);
      if (dirPrev && dir !== dirPrev) giros++;
      dirPrev = dir;
    }
  }
  return largo > 120 && giros >= 2; // unidades: % del ancho del QR
}

export function QrPanel({ fase, cobro, error, onRetirar, onReintentar }: Props) {
  const svg = useQrSvg(cobro?.qrString);
  const restante = useRestante(cobro?.expiresAt, fase === "listo");
  const [trazo, setTrazo] = useState<Punto[]>([]);
  const trazoRef = useRef<Punto[]>([]);
  const [pista, setPista] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const dibujando = useRef(false);

  const fijarTrazo = (t: Punto[]) => {
    trazoRef.current = t;
    setTrazo(t);
  };

  // Nuevo QR o cambio de estado: limpia rayón (salvo al retirar) y pista.
  useEffect(() => {
    if (fase !== "cancelado") fijarTrazo([]);
    setPista(false);
  }, [cobro?.id, fase]);

  useEffect(() => {
    if (!pista) return;
    const id = window.setTimeout(() => setPista(false), 2500);
    return () => window.clearTimeout(id);
  }, [pista]);

  const punto = (e: React.PointerEvent): Punto => {
    const r = area.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
  };

  // Se puede rayar un QR vigente, uno expirado o la pantalla de error: todo lleva a "sin cobro".
  const puedeRayar = fase === "listo" || fase === "expirado" || fase === "error";
  const suprimirClic = useRef(false);
  const onDown = (e: React.PointerEvent) => {
    if (!puedeRayar || (e.pointerType === "mouse" && e.button !== 0)) return;
    dibujando.current = true;
    try {
      area.current?.setPointerCapture(e.pointerId);
    } catch {
      /* algunos navegadores no permiten capturar este puntero */
    }
    setPista(false);
    fijarTrazo([punto(e)]);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!dibujando.current) return;
    fijarTrazo([...trazoRef.current, punto(e)]);
  };
  const onUp = () => {
    if (!dibujando.current) return;
    dibujando.current = false;
    if (esRayon(trazoRef.current)) {
      suprimirClic.current = true; // el rayón no debe "tocar" el botón que quedó debajo
      window.setTimeout(() => (suprimirClic.current = false), 400);
      onRetirar();
    } else {
      fijarTrazo([]);
      if (fase === "listo") setPista(true); // un toque sobre el QR enseña el gesto
    }
  };
  const onCancel = () => {
    // El navegador tomó el toque (p. ej. para desplazar): no cuenta como rayón ni como toque.
    dibujando.current = false;
    fijarTrazo([]);
  };

  const pagado = fase === "pagado";

  return (
    <div className="qr-columna">
      <section className={`qr-marco fase-${fase}`} aria-label="Código QR de cobro">
        {pagado ? (
          <div className="qr-pagado" role="status">
            <div className="qr-pagado-icono">
              <Icon name="checkCircleFill" size={56} />
            </div>
            <span className="t-display tabular">Pagado{cobro?.code ? ` #${cobro.code}` : ""}</span>
          </div>
        ) : (
          <div
            ref={area}
            className={`qr-area ${puedeRayar ? "rayable" : ""}`}
            data-cobro={cobro?.id}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onCancel}
            onClickCapture={(e) => {
              if (suprimirClic.current) {
                e.stopPropagation();
                e.preventDefault();
              }
            }}
          >
            {svg && (fase === "listo" || fase === "cancelado" || fase === "expirado") && (
              <div className="qr-img" dangerouslySetInnerHTML={{ __html: svg }} />
            )}

            {trazo.length > 1 && (
              <svg className="qr-rayon" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <polyline points={trazo.map((p) => `${p.x},${p.y}`).join(" ")} />
              </svg>
            )}

            {fase === "cancelado" && (
              <div className="qr-capa sutil">
                <span className="t-title-lg">QR retirado</span>
              </div>
            )}

            {pista && fase === "listo" && (
              <div className="qr-capa">
                <div className="pista-dibujo">
                  <svg width="180" height="96" viewBox="0 0 180 96" fill="none" aria-hidden="true">
                    <path d="M18 76 C 48 20, 72 80, 102 22 C 122 68, 144 26, 164 62" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <Icon name="gesture" size={40} className="pista-mano" />
                </div>
                <span className="t-title-lg">Raya el QR para quitarlo</span>
                <span className="t-label-sm texto-var">Si ya fue pagado: "QR retirado"</span>
              </div>
            )}

            {fase === "cargando" && (
              <div className="qr-capa">
                <div className="spinner" />
                <span className="t-title-lg">Solicitando QR, espere por favor.</span>
              </div>
            )}

            {fase === "sin-cobro" && (
              <div className="qr-capa baja">
                <div className="circulo-tonal grande">
                  <Icon name="qrCodeScanner" size={40} />
                </div>
                <span className="t-title-lg">Nada por cobrar · toca un atajo</span>
              </div>
            )}

            {fase === "expirado" && (
              <button type="button" className="qr-capa" onClick={onReintentar}>
                <div className="circulo-tonal">
                  <Icon name="schedule" size={32} />
                </div>
                <span className="t-title-lg">QR expirado</span>
                <span className="t-body-md texto-var">Toca para generar otro</span>
              </button>
            )}

            {fase === "error" && (
              <div className="qr-capa">
                <div className="circulo-tonal error">
                  <Icon name="cancel" size={32} />
                </div>
                <span className="t-title-lg">No se generó el QR</span>
                <span className="t-body-md texto-var">{error ?? "Intenta de nuevo"}</span>
                <button type="button" className="btn-tonal error compacto" onClick={onReintentar}>
                  Reintentar
                </button>
              </div>
            )}
          </div>
        )}
      </section>
      <p className="t-body-md texto-var centrado">
        Escanea desde la app de tu banco · CoDi
        {restante && ` · ${restante}`}
      </p>
    </div>
  );
}
