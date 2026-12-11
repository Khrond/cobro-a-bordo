export interface Config {
  peyApiKey: string;
  peyWebhookSecret: string;
  driverPin: string;
  sessionSecret: string;
  port: number;
  dataDir: string;
  peyBaseUrl: string;
  /** Segundos de vida de cada QR. pey exige 0 (sin expiración) o >= 360. */
  qrExpiration: number;
  /** Tope de monto por cobro, en pesos. */
  maxAmount: number;
  secureCookies: boolean;
}

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Falta la variable de entorno ${name} (ver .env.example)`);
  return value;
}

export function loadConfig(): Config {
  return {
    peyApiKey: required("PEY_API_KEY"),
    peyWebhookSecret: required("PEY_WEBHOOK_SECRET"),
    driverPin: required("DRIVER_PIN"),
    sessionSecret: required("SESSION_SECRET"),
    port: Number(process.env.PORT ?? 8787),
    dataDir: process.env.DATA_DIR ?? "./data",
    peyBaseUrl: process.env.PEY_BASE_URL ?? "https://api.pey.mx",
    qrExpiration: Math.max(360, Number(process.env.QR_EXPIRATION ?? 360)),
    maxAmount: Number(process.env.MAX_AMOUNT ?? 5000),
    secureCookies: process.env.NODE_ENV === "production",
  };
}
