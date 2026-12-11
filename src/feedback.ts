/** Vibración + campanita al recibir un pago. El audio se "desbloquea" con el primer toque. */

let ctx: AudioContext | null = null;

export function desbloquearAudio() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as any).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
}

function tono(freq: number, start: number, dur: number, gain = 0.35) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, ctx.currentTime + start);
  g.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + dur + 0.05);
}

export function avisarPago() {
  navigator.vibrate?.([180, 80, 180]);
  desbloquearAudio();
  tono(880, 0, 0.18);
  tono(1318.5, 0.14, 0.35);
}

export function avisarRechazo() {
  navigator.vibrate?.([400]);
  desbloquearAudio();
  tono(220, 0, 0.4, 0.3);
}

/** Mantiene la pantalla encendida mientras la app está visible (va en el tablero). */
export function mantenerPantalla() {
  let lock: WakeLockSentinel | null = null;
  const pedir = async () => {
    try {
      if (document.visibilityState === "visible" && "wakeLock" in navigator) {
        lock = await navigator.wakeLock.request("screen");
      }
    } catch {
      /* el navegador puede negarlo (batería baja, etc.) */
    }
  };
  void pedir();
  const onVis = () => void pedir();
  document.addEventListener("visibilitychange", onVis);
  return () => {
    document.removeEventListener("visibilitychange", onVis);
    void lock?.release();
  };
}
