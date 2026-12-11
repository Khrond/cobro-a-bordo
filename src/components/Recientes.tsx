import type { Pago } from "../api";
import { hhmm, money } from "../format";

export function Recientes({ pagos }: { pagos: Pago[] }) {
  return (
    <section className="recientes">
      <h2>Pagos recientes</h2>
      {pagos.length === 0 ? (
        <p className="nota">Aún no hay pagos.</p>
      ) : (
        <ul>
          {pagos.map((p) => (
            <li key={p.transactionId} className={p.status}>
              <span className="r-monto">{money(p.amount)}</span>
              <span className="r-codigo">#{p.code}</span>
              {p.status === "rechazado" ? (
                <span className="r-etiqueta rechazado">Rechazado</span>
              ) : p.fueraDeTiempo ? (
                <span className="r-etiqueta atencion" title="Pagó un QR anterior o cancelado">QR anterior</span>
              ) : (
                <span className="r-etiqueta" />
              )}
              <time className="r-hora" dateTime={new Date(p.paidAt).toISOString()}>{hhmm(p.paidAt)}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
