/**
 * Cobro REAL de prueba (sin front): crea un QR en pey y lo dibuja en la terminal.
 * Uso:  npx tsx --env-file=.env scripts/cobro-prueba.ts 1 "Prueba Cobro a Bordo"
 * Paga desde la app de tu banco y revisa que el webhook llegue (logs del servidor).
 */
import QRCode from "qrcode";
import { createPeyClient } from "../server/pey.js";

const amount = Number(process.argv[2] ?? 1);
const concept = (process.argv[3] ?? "Prueba Cobro a Bordo").slice(0, 40);
const apiKey = process.env.PEY_API_KEY;
if (!apiKey) throw new Error("Falta PEY_API_KEY en .env");

const pey = createPeyClient({ apiKey, baseUrl: process.env.PEY_BASE_URL ?? "https://api.pey.mx" });
const numRef = String(Math.floor(Math.random() * 9_999_999) + 1);
const qr = await pey.createQr({ amount, concept, expiration: 360, numRef });

console.log(await QRCode.toString(qr.qrString, { type: "terminal", small: true }));
console.log(`QR creado  id(codiQrId)=${qr.id}  numRef=${numRef}  monto=$${amount.toFixed(2)}  expira en 6 min`);
