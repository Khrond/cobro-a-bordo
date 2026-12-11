/** Cliente mínimo del API de pey (docs.pey.mx). Solo corre en el servidor. */

export interface CreateQrInput {
  /** Pesos MXN (no centavos), máximo 2 decimales. */
  amount: number;
  /** Máximo 40 caracteres, lo ve quien paga. */
  concept: string;
  /** Segundos; 0 = sin expiración, mínimo 360. */
  expiration: number;
  /** 1 a 7 dígitos, como string. */
  numRef: string;
}

export interface CreateQrResult {
  /** IDC asignado por Banxico; llega como codiQrId en el webhook. */
  id: string;
  /** Contenido a codificar en el QR. */
  qrString: string;
}

export class PeyError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly type?: string,
    readonly requestId?: string,
  ) {
    super(message);
  }
}

export interface PeyClient {
  createQr(input: CreateQrInput): Promise<CreateQrResult>;
}

export function createPeyClient(opts: {
  apiKey: string;
  baseUrl: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): PeyClient {
  const doFetch = opts.fetchImpl ?? fetch;
  return {
    async createQr(input) {
      const res = await doFetch(`${opts.baseUrl}/codi/qr`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${opts.apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 15_000),
      });
      const text = await res.text();
      let body: any = null;
      try {
        body = text ? JSON.parse(text) : null;
      } catch {
        /* respuesta no JSON */
      }
      if (!res.ok) {
        const err = body?.error ?? {};
        throw new PeyError(
          err.message ?? `pey respondió ${res.status}`,
          res.status,
          err.type,
          err.requestId,
        );
      }
      if (typeof body?.id !== "string" || typeof body?.qrString !== "string") {
        throw new PeyError("Respuesta de pey sin id o qrString", 502);
      }
      return { id: body.id, qrString: body.qrString };
    },
  };
}
