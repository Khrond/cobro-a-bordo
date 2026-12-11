import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "./api";
import { ATAJOS_INICIALES, cargarAtajos, guardarAtajos, type Atajo, type Tarifa } from "./atajos";
import { EditorAtajos } from "./components/EditorAtajos";
import { Pin } from "./components/Pin";
import { QrPanel } from "./components/QrPanel";
import { Recientes } from "./components/Recientes";
import { Tarifas } from "./components/Tarifas";
import { Teclado } from "./components/Teclado";
import { desbloquearAudio, mantenerPantalla } from "./feedback";
import { useCaja } from "./useCaja";

type Sesion = "revisando" | "fuera" | "dentro";

export function App() {
  const [sesion, setSesion] = useState<Sesion>("revisando");

  useEffect(() => {
    api.sesion().then(
      () => setSesion("dentro"),
      (err) => setSesion(err instanceof ApiError && err.status === 401 ? "fuera" : "dentro"),
    );
  }, []);

  if (sesion === "revisando") return <main className="pantalla-pin" aria-busy="true" />;
  if (sesion === "fuera") return <Pin onEntrar={() => setSesion("dentro")} />;
  return <Caja onSalir={() => setSesion("fuera")} />;
}

function Caja({ onSalir }: { onSalir: () => void }) {
  const caja = useCaja(onSalir);
  const [atajos, setAtajos] = useState<Atajo[]>(() => cargarAtajos());
  const [hoja, setHoja] = useState<"teclado" | "atajos" | null>(null);

  useEffect(() => mantenerPantalla(), []);
  useEffect(() => caja.arrancar(atajos[0] ?? ATAJOS_INICIALES[0]!), []); // eslint-disable-line react-hooks/exhaustive-deps

  const elegir = useCallback(
    (t: Tarifa) => {
      desbloquearAudio();
      void caja.cobrar(t);
    },
    [caja.cobrar], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const salir = async () => {
    await api.salir().catch(() => {});
    onSalir();
  };

  return (
    <main className="caja">
      <header className="barra">
        <div className="marca">
          <img src="/icon.svg" alt="" width={28} height={28} />
          <span>Cobro a Bordo</span>
        </div>
        <span className={`conexion ${caja.conectado ? "ok" : "caida"}`} title={caja.conectado ? "Conectado" : "Reconectando…"}>
          {caja.conectado ? "En línea" : "Reconectando…"}
        </span>
      </header>

      <QrPanel
        fase={caja.fase}
        cobro={caja.cobro}
        tarifa={caja.tarifa}
        error={caja.error}
        onCancelar={() => void caja.cancelar()}
        onReintentar={caja.reintentar}
      />

      <div className="controles">
        <Tarifas
          atajos={atajos}
          activa={caja.tarifa}
          onElegir={elegir}
          onMontoLibre={() => setHoja("teclado")}
          onEditar={() => setHoja("atajos")}
        />
        <Recientes pagos={caja.pagos} />
        <footer className="pie">
          <a href="/privacidad.html">Aviso de privacidad</a>
          <button className="btn-texto" onClick={salir}>Salir</button>
        </footer>
      </div>

      {hoja && <div className="velo" onClick={() => setHoja(null)} />}
      {hoja === "teclado" && (
        <Teclado
          onCerrar={() => setHoja(null)}
          onCobrar={(monto) => {
            setHoja(null);
            elegir({ ruta: "Monto libre", monto });
          }}
        />
      )}
      {hoja === "atajos" && (
        <EditorAtajos
          atajos={atajos}
          onCerrar={() => setHoja(null)}
          onGuardar={(nuevos) => {
            guardarAtajos(nuevos);
            setAtajos(nuevos);
            setHoja(null);
          }}
        />
      )}
    </main>
  );
}
