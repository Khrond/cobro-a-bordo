import type { Cobro, Pago } from "./store.js";

export type AppEvent =
  | { type: "pago"; pago: Pago; cobro: Cobro | null }
  | { type: "cobro"; cobro: Cobro };

type Listener = (event: AppEvent) => void;

/** Bus en memoria para empujar eventos a las pantallas conectadas por SSE. */
export class EventBus {
  private listeners = new Set<Listener>();

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  emit(event: AppEvent) {
    for (const fn of this.listeners) {
      try {
        fn(event);
      } catch {
        /* un cliente roto no tumba a los demás */
      }
    }
  }

  get size() {
    return this.listeners.size;
  }
}
