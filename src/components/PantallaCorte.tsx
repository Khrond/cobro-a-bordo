import { useCallback, useEffect, useState } from "react";
import { api, ApiError, type Corte, type EstadoCortes, type Pago } from "../api";
import { csvCorte, etiquetaRango, rango, resumir, textoCorte, type Periodo } from "../corte";
import { hhmm, money } from "../format";
import { Icon } from "../icons";
import { Encabezado } from "./Encabezado";

interface Props {
  ruta: string;
  onVolver: () => void;
  onSesionPerdida: () => void;
}

type Pestana = Periodo | "cortes";

const PESTANAS: [Pestana, string][] = [
  ["turno", "Turno"],
  ["hoy", "Hoy"],
  ["semana", "7 días"],
  ["cortes", "Cortes"],
];

const diaCorto = new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric" });

/**
 * Corte de caja. El historial no se borra; se organiza en cortes: "Cerrar turno" guarda en el
 * servidor el periodo con sus totales y abre uno nuevo.
 */
export function PantallaCorte({ ruta, onVolver, onSesionPerdida }: Props) {
  const [pestana, setPestana] = useState<Pestana>("turno");
  const [estado, setEstado] = useState<EstadoCortes | null>(null);
  const [corteAbierto, setCorteAbierto] = useState<Corte | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [version, setVersion] = useState(0);

  const fallo = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) return onSesionPerdida();
      setError(err instanceof Error ? err.message : "No se pudo cargar");
    },
    [onSesionPerdida],
  );

  useEffect(() => {
    setError(null);
    api.cortes().then(setEstado, fallo);
  }, [fallo, version]);

  useEffect(() => {
    if (!aviso) return;
    const id = window.setTimeout(() => setAviso(null), 2500);
    return () => window.clearTimeout(id);
  }, [aviso]);

  const cerrar = async () => {
    if (!confirmar) return setConfirmar(true);
    setConfirmar(false);
    try {
      const c = await api.cerrarTurno();
      setAviso(`Corte guardado: ${money(c.total)}. Empieza un turno nuevo.`);
      setVersion((v) => v + 1);
    } catch (err) {
      fallo(err);
    }
  };

  const volver = () => (corteAbierto ? setCorteAbierto(null) : onVolver());

  let contenido: React.ReactNode = null;
  if (!estado) {
    contenido = !error && <div className="corte-cargando"><div className="spinner" /></div>;
  } else if (corteAbierto) {
    contenido = <Reporte ruta={ruta} desde={corteAbierto.desde} hasta={corteAbierto.hasta} titulo="Corte cerrado" onError={fallo} onAviso={setAviso} />;
  } else if (pestana === "cortes") {
    contenido = <ListaCortes cortes={estado.cortes} onAbrir={setCorteAbierto} />;
  } else {
    const r = rango(pestana, estado.turno.desde);
    contenido = (
      <>
        <Reporte
          key={`${pestana}-${version}`}
          ruta={ruta}
          desde={r.desde}
          hasta={r.hasta}
          titulo={pestana === "turno" ? "Turno abierto" : undefined}
          onError={fallo}
          onAviso={setAviso}
        />
        {pestana === "turno" && (
          <div className="acciones">
            <button type="button" className={`btn-pildora ${confirmar ? "acento" : ""}`} onClick={cerrar}>
              <Icon name="receiptLong" size={22} />
              <span className="t-title-lg">{confirmar ? "Toca otra vez para hacer el corte" : "Hacer corte y cerrar turno"}</span>
            </button>
            <p className="t-label-sm texto-var centrado">El corte se guarda en el historial; no se borra ningún pago.</p>
          </div>
        )}
      </>
    );
  }

  return (
    <main className="pantalla">
      <Encabezado titulo={corteAbierto ? "Detalle del corte" : "Corte de caja"} onIcono={volver} derecha={ruta} />
      <div className="pantalla-cuerpo">
        {!corteAbierto && (
          <div className="segmentos cuatro" role="group" aria-label="Periodo">
            {PESTANAS.map(([valor, texto]) => (
              <button
                key={valor}
                type="button"
                aria-pressed={pestana === valor}
                onClick={() => {
                  setPestana(valor);
                  setConfirmar(false);
                }}
              >
                {texto}
              </button>
            ))}
          </div>
        )}
        {error && (
          <p className="t-label-lg texto-error" role="alert">
            {error} ·{" "}
            <button type="button" className="enlace" onClick={() => setVersion((v) => v + 1)}>
              Reintentar
            </button>
          </p>
        )}
        {contenido}
        {aviso && (
          <div className="toast" role="status">
            {aviso}
          </div>
        )}
      </div>
    </main>
  );
}

function ListaCortes({ cortes, onAbrir }: { cortes: Corte[]; onAbrir: (c: Corte) => void }) {
  if (cortes.length === 0) {
    return <p className="t-body-md texto-var centrado corte-vacio">Aún no hay cortes. En «Turno» toca «Hacer corte» al terminar tu jornada.</p>;
  }
  return (
    <section className="grupo" aria-label="Cortes anteriores">
      <div className="grupo-cabeza">
        <span className="t-label-sm texto-primario">Cortes anteriores ({cortes.length})</span>
      </div>
      {cortes.map((c) => (
        <button key={c.id} type="button" className="fila-atajo fila-corte" onClick={() => onAbrir(c)}>
          <span className="fila-izq columna">
            <span className="t-title-md">{etiquetaRango(c.desde, c.hasta)}</span>
            <span className="t-label-sm texto-var">
              {c.pagos} {c.pagos === 1 ? "pago" : "pagos"}
              {c.rechazados ? ` · ${c.rechazados} rechazados` : ""}
            </span>
          </span>
          <span className="fila-der">
            <span className="t-headline-md tabular fila-monto">{money(c.total)}</span>
            <Icon name="chevronRight" size={18} className="texto-var" />
          </span>
        </button>
      ))}
    </section>
  );
}

interface ReporteProps {
  ruta: string;
  desde: number;
  hasta: number;
  titulo?: string;
  onError: (e: unknown) => void;
  onAviso: (t: string) => void;
}

function Reporte({ ruta, desde, hasta, titulo, onError, onAviso }: ReporteProps) {
  const [pagos, setPagos] = useState<Pago[] | null>(null);

  useEffect(() => {
    setPagos(null);
    api.historial(desde, hasta).then(setPagos, onError);
  }, [desde, hasta, onError]);

  const r = resumir(pagos ?? []);
  const varios = new Date(desde).toDateString() !== new Date(Math.min(hasta, Date.now())).toDateString();

  const compartir = async () => {
    const texto = textoCorte(ruta, desde, hasta, r);
    try {
      if (navigator.share) return void (await navigator.share({ title: `Corte · ${ruta}`, text: texto }));
      await navigator.clipboard.writeText(texto);
      onAviso("Corte copiado: pégalo en WhatsApp");
    } catch {
      /* se canceló el menú de compartir */
    }
  };

  const descargar = () => {
    const url = URL.createObjectURL(new Blob([csvCorte(pagos ?? [])], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `corte-${new Date(desde).toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <section className="tarjeta corte-total" aria-live="polite">
        <span className="t-label-lg texto-var">
          {titulo ? `${titulo} · ` : ""}
          {etiquetaRango(desde, hasta)}
        </span>
        <span className="t-display grande tabular">{pagos ? money(r.total) : "—"}</span>
        <span className="t-label-lg texto-var">Total cobrado con CoDi</span>
        <div className="corte-cifras">
          <div>
            <span className="t-headline-md tabular">{pagos ? r.pagos : "—"}</span>
            <span className="t-label-sm texto-var">pagos</span>
          </div>
          <div>
            <span className="t-headline-md tabular">{pagos ? money(r.promedio) : "—"}</span>
            <span className="t-label-sm texto-var">promedio</span>
          </div>
          <div className={r.rechazados ? "texto-error" : ""}>
            <span className="t-headline-md tabular">{pagos ? r.rechazados : "—"}</span>
            <span className="t-label-sm texto-var">rechazados</span>
          </div>
        </div>
        <div className="corte-botones">
          <button type="button" className="btn-tonal" disabled={!pagos} onClick={compartir}>
            <Icon name="share" />
            <span className="t-title-md">Compartir</span>
          </button>
          <button type="button" className="btn-tonal" disabled={!pagos?.length} onClick={descargar}>
            <Icon name="download" />
            <span className="t-title-md">CSV</span>
          </button>
        </div>
      </section>

      {pagos && r.porTarifa.length > 0 && (
        <section className="grupo" aria-label="Por tarifa">
          <div className="grupo-cabeza">
            <span className="t-label-sm texto-primario">Por tarifa</span>
          </div>
          {r.porTarifa.map((t) => (
            <div key={t.tarifa} className="fila-atajo">
              <span className="t-title-md recorte">{t.tarifa}</span>
              <span className="fila-der">
                <span className="t-label-lg texto-var">
                  {t.pagos} {t.pagos === 1 ? "pago" : "pagos"}
                </span>
                <span className="t-headline-md tabular fila-monto">{money(t.total)}</span>
              </span>
            </div>
          ))}
        </section>
      )}

      {pagos ? (
        <section className="grupo" aria-label="Pagos del periodo">
          <div className="grupo-cabeza">
            <span className="t-label-sm texto-primario">Pagos ({pagos.length})</span>
          </div>
          {pagos.length === 0 ? (
            <p className="t-body-md texto-var centrado corte-vacio">Sin pagos en este periodo.</p>
          ) : (
            <ul className="corte-lista">
              {pagos.map((p) => (
                <li key={p.transactionId} className={p.status}>
                  <span className="t-body-md texto-var">
                    {varios ? `${diaCorto.format(p.paidAt)} ` : ""}
                    {hhmm(p.paidAt)}
                  </span>
                  <span className="t-body-md recorte">
                    #{p.code}
                    {p.banco ? ` · ${p.banco}` : ""}
                    {p.status === "rechazado" ? " · Rechazado" : p.fueraDeTiempo ? " · QR anterior" : ""}
                  </span>
                  <span className="t-title-md corte-monto">{money(p.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <div className="corte-cargando">
          <div className="spinner" />
        </div>
      )}
    </>
  );
}
