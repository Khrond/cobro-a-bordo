const pesos = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  currencyDisplay: "narrowSymbol",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** $1,250.00 — siempre con comas y dos decimales. */
export function money(amount: number) {
  return pesos.format(amount);
}

const hora = new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit", hour12: false });

export function hhmm(ms: number) {
  return hora.format(new Date(ms));
}
