import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "./api";
import { ATAJOS_INICIALES, cargarAtajos, guardarAtajos, nombreAtajo, type Atajo, type Tarifa } from "./atajos";
import { BannerCobro } from "./components/BannerCobro";
import { CuadriculaAtajos } from "./components/CuadriculaAtajos";
import { Encabezado } from "./components/Encabezado";
import { FormAtajo } from "./components/FormAtajo";
import { MenuLateral } from "./components/MenuLateral";
import { PantallaAtajos } from "./components/PantallaAtajos";
import { PantallaConfig } from "./components/PantallaConfig";
import { PantallaCorte } from "./components/PantallaCorte";
import { PantallaMontoLibre } from "./components/PantallaMontoLibre";
import { PantallaPin } from "./components/PantallaPin";
import { QrPanel } from "./components/QrPanel";
import { RuedaPagos } from "./components/RuedaPagos";
import { desbloquearAudio, mantenerPantalla } from "./feedback";
import { Icon } from "./icons";
import { cargarRuta, guardarRuta, useEnLinea, useTema } from "./preferencias";
import { useCaja } from "./useCaja";

type Sesion = "revisando" | "fuera" | "dentro";

async function validarPin(pin: string): Promise<string | null> {
  try {
    await api.entrar(pin);
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : "No se pudo validar el PIN";
  }
}

export function App() {
  const [sesion, setSesion] = useState<Sesion>("revisando");
  const [ruta, setRuta] = useState(cargarRuta);
  const tema = useTema();

  useEffect(() => {
    api.sesion().then(
      () => setSesion("dentro"),
      (err) => setSesion(err instanceof ApiError && err.status === 401 ? "fuera" : "dentro"),
    );
  }, []);

  if (sesion === "revisando") return <main className="pantalla" aria-busy="true" />;
  if (sesion === "fuera") {
    return (
      <PantallaPin
        titulo="Cobro a Bordo"
        ruta={ruta}
        onPin={async (pin) => {
          const err = await validarPin(pin);
          if (!err) setSesion("dentro");
          return err;
        }}
      />
    );
  }
  return <Dentro ruta={ruta} setRuta={setRuta} tema={tema} onSalir={() => setSesion("fuera")} />;
}

type Vista =
  | { v: "caja" }
  | { v: "atajos" }
  | { v: "form"; atajo?: Atajo }
  | { v: "monto" }
  | { v: "config-pin" }
  | { v: "config" }
  | { v: "corte-pin" }
  | { v: "corte" };

function Dentro({
  ruta,
  setRuta,
  tema: [tema, setTema],
  onSalir,
}: {
  ruta: string;
  setRuta: (r: string) => void;
  tema: ReturnType<typeof useTema>;
  onSalir: () => void;
}) {
  const caja = useCaja(onSalir);
  const hayRed = useEnLinea();
  const [atajos, setAtajosState] = useState<Atajo[]>(cargarAtajos);
  const [vista, setVista] = useState<Vista>({ v: "caja" });
  const [menu, setMenu] = useState(false);

  const setAtajos = (a: Atajo[]) => {
    guardarAtajos(a);
    setAtajosState(a);
  };

  useEffect(() => mantenerPantalla(), []);
  // Al entrar: QR listo con la última tarifa o el atajo predeterminado (★).
  useEffect(() => {
    const pred = atajos[0] ?? ATAJOS_INICIALES[0]!;
    caja.arrancar({ nombre: nombreAtajo(pred), monto: pred.monto, cantidad: 1 });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cobrar = useCallback(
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

  const irCaja = () => setVista({ v: "caja" });

  switch (vista.v) {
    case "atajos":
      return (
        <PantallaAtajos
          ruta={ruta}
          atajos={atajos}
          onOrdenar={setAtajos}
          onEditar={(a) => setVista({ v: "form", atajo: a })}
          onAnadir={() => setVista({ v: "form" })}
          onVolver={irCaja}
        />
      );
    case "form":
      return (
        <FormAtajo
          ruta={ruta}
          atajo={vista.atajo}
          onVolver={() => setVista({ v: "atajos" })}
          onEliminar={(a) => {
            setAtajos(atajos.filter((x) => x.id !== a.id));
            setVista({ v: "atajos" });
          }}
          onGuardar={(a) => {
            const existe = atajos.some((x) => x.id === a.id);
            setAtajos(existe ? atajos.map((x) => (x.id === a.id ? a : x)) : [...atajos, a]);
            setVista({ v: "atajos" });
          }}
        />
      );
    case "monto":
      return (
        <PantallaMontoLibre
          ruta={ruta}
          onVolver={irCaja}
          onCobrar={(monto) => {
            irCaja();
            cobrar({ nombre: "Monto libre", monto, cantidad: 1 });
          }}
        />
      );
    case "config-pin":
      return (
        <PantallaPin
          titulo="Configuración"
          ruta={ruta}
          onVolver={irCaja}
          onPin={async (pin) => {
            const err = await validarPin(pin);
            if (!err) setVista({ v: "config" });
            return err;
          }}
        />
      );
    case "corte-pin":
      return (
        <PantallaPin
          titulo="Corte de caja"
          ruta={ruta}
          onVolver={irCaja}
          onPin={async (pin) => {
            const err = await validarPin(pin);
            if (!err) setVista({ v: "corte" });
            return err;
          }}
        />
      );
    case "corte":
      return <PantallaCorte ruta={ruta} onVolver={irCaja} onSesionPerdida={onSalir} />;
    case "config":
      return (
        <PantallaConfig
          ruta={ruta}
          onVolver={irCaja}
          onGuardar={(r) => {
            guardarRuta(r);
            setRuta(cargarRuta());
            irCaja();
          }}
        />
      );
  }

  return (
    <main className="pantalla caja">
      <div className="caja-arriba">
        <Encabezado
          titulo={ruta}
          icono="menu"
          etiquetaIcono="Abrir menú"
          onIcono={() => setMenu(true)}
          derecha={
            hayRed && caja.conectado ? (
              <span className="foco en-linea" role="status" aria-label="En línea" title="En línea" />
            ) : (
              <span className="sin-conexion" role="status">
                <span className="foco" aria-hidden="true" />
                <Icon name="wifiOff" size={16} /> {hayRed ? "Reconectando…" : "Sin conexión"}
              </span>
            )
          }
        />
        <BannerCobro fase={caja.fase} tarifa={caja.tarifa} onCantidad={caja.cambiarCantidad} />
      </div>

      <QrPanel fase={caja.fase} cobro={caja.cobro} error={caja.error} onRetirar={() => void caja.cancelar()} onReintentar={caja.reintentar} />

      <div className="caja-abajo">
        <CuadriculaAtajos
          atajos={atajos}
          activa={caja.tarifa}
          apagados={caja.fase === "pagado"}
          onElegir={(a) => cobrar({ nombre: nombreAtajo(a), monto: a.monto, cantidad: 1 })}
          onAnadir={() => setVista({ v: "form" })}
          onMontoLibre={() => setVista({ v: "monto" })}
        />
        <RuedaPagos pagos={caja.pagos} />
      </div>

      {menu && (
        <MenuLateral
          ruta={ruta}
          tema={tema}
          onTema={setTema}
          onCerrar={() => setMenu(false)}
          onAtajos={() => {
            setMenu(false);
            setVista({ v: "atajos" });
          }}
          onCorte={() => {
            setMenu(false);
            setVista({ v: "corte-pin" });
          }}
          onConfig={() => {
            setMenu(false);
            setVista({ v: "config-pin" });
          }}
          onSalir={salir}
        />
      )}
    </main>
  );
}
