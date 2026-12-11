import { useState } from "react";
import { api } from "../api";
import { desbloquearAudio } from "../feedback";

export function Pin({ onEntrar }: { onEntrar: () => void }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    desbloquearAudio();
    setEnviando(true);
    setError(null);
    try {
      await api.entrar(pin);
      onEntrar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo entrar");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <main className="pantalla-pin">
      <img src="/icon.svg" alt="" width={88} height={88} />
      <h1>Cobro a Bordo</h1>
      <p className="nota">Cobra el pasaje con CoDi desde el tablero.</p>
      <form onSubmit={enviar}>
        <label htmlFor="pin">PIN del chofer</label>
        <input
          id="pin"
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          autoFocus
        />
        {error && <p className="aviso-error">{error}</p>}
        <button className="btn-grande primario" disabled={!pin || enviando}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>
      </form>
      <a className="enlace-privacidad" href="/privacidad.html">Aviso de privacidad</a>
    </main>
  );
}
