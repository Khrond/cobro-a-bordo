/**
 * Nombre corto del banco a partir del código de institución SPEI que pey manda en
 * metadata.bankCode. Solo guardamos este nombre: nunca la CLABE ni otros datos del pagador.
 */
const BANCOS: Record<string, string> = {
  "40002": "Banamex",
  "40012": "BBVA",
  "40014": "Santander",
  "40021": "HSBC",
  "40030": "BanBajío",
  "40036": "Inbursa",
  "40044": "Scotiabank",
  "40058": "Banregio",
  "40062": "Afirme",
  "40072": "Banorte",
  "40127": "Azteca",
  "40137": "BanCoppel",
  "40166": "Bienestar",
  "90638": "Nu",
  "90646": "STP",
  "90722": "Mercado Pago",
};

export function nombreBanco(bankCode: unknown): string | undefined {
  if (typeof bankCode !== "string" && typeof bankCode !== "number") return undefined;
  return BANCOS[String(bankCode).trim()];
}
