# CLAUDE.md

Este archivo orienta a Claude Code (claude.ai/code) cuando trabaja con el código de este repositorio.

## Qué es

Cobro a Bordo: una PWA que convierte un celular en el tablero de un taxi o combi en una caja para cobrar con **CoDi**. El chofer toca una tarifa, el servidor crea un QR CoDi real con el API de **pey**, el pasajero paga desde la app de su banco y el webhook de pey pone la pantalla en verde vía SSE. La interfaz, los identificadores, los comentarios, los mensajes de log y los mensajes de commit están en **español (es-MX)**; conserva esa convención.

## Commits y pull requests

No menciones a Claude como colaborador ni como autor: los mensajes de commit no llevan `Co-Authored-By` ni ninguna otra línea de atribución, y las descripciones de pull requests no llevan «Generated with Claude Code» ni nada parecido.

## Comandos

```bash
npm install
npm run dev:fake      # backend en :8787 con pey SIMULADO (PIN 1234, datos en ./data-dev)
npx vite              # (o npm run dev:web) landing en :5173/, app en :5173/app/; redirige /api y /webhooks a :8787
npm run dev:server    # backend contra pey real, lee .env (ver .env.example)
npm test              # pruebas del servidor (node:test con tsx)
npx tsx --test --test-name-pattern="<regex>" server/app.test.ts   # una sola prueba
npm run typecheck     # servidor + front
npm run build         # front (dist/) + servidor (dist-server/); falla si falta alguno de los dos HTML de entrada
npx tsx --env-file=.env scripts/cobro-prueba.ts 1   # crea un QR REAL de $1.00 y lo dibuja en la terminal
```

En modo simulado, `POST /api/dev/pagar/<id>` simula el webhook de pago (`server/fake.ts`). Esa ruta solo existe con `PEY_FAKE=1`, y el servidor se niega a arrancar así si `NODE_ENV=production`.

No hay linter configurado. Las pruebas solo cubren el servidor (`server/app.test.ts`): ejercitan la app de Hono con `app.request(...)`, un `PeyClient` de prueba, `new Store(null)` (en memoria, sin archivos) y firman los webhooks con la librería real `standardwebhooks`.

## Arquitectura

**Dos entradas de Vite, un solo proceso de servidor.**
- `index.html` (en la raíz) es la landing estática en `/`; `app/index.html` + `src/` es la app de React en `/app/`. Ambas son entradas en `vite.config.ts`. El service worker (vite-plugin-pwa) tiene alcance solo sobre `/app/` y nunca debe interceptar `/api/` ni `/webhooks/`.
- En producción, `server/index.ts` sirve `dist/` él mismo (landing en `/`, fallback de SPA para `/app/*`), detrás de nginx o Caddy. Docker escucha en `127.0.0.1:8787`; la configuración está en `deploy/`.

**Servidor (`server/`, Node + Hono, ESM con sufijo `.js` en los imports):**
- `app.ts`: `createApp(deps)` arma todas las rutas con `config`, `pey`, `store`, `bus` inyectados y un `now()` opcional (para las pruebas). Contiene la sesión (PIN → cookie firmada `HttpOnly`), los límites de peticiones de ventana fija en memoria, la creación de cobros, los cortes de caja, el flujo SSE `/api/eventos` y el manejador del webhook de pey. `startExpiryTimer` marca los QR expirados y emite eventos.
- `pey.ts`: el único lugar que habla con pey (`POST /codi/qr`); en desarrollo lo reemplaza `fake.ts`.
- `store.ts`: estado de un solo proceso. Los cobros (QR pendientes) viven solo en memoria (máximo 500). Los pagos y los cortes se guardan **solo agregando renglones** en `DATA_DIR/pagos.jsonl` y `DATA_DIR/cortes.jsonl` y se recargan al arrancar (se omiten renglones dañados y se quitan duplicados por `transactionId`). Incluye una migración desde el antiguo `pagos.json`.
- `events.ts`: `EventBus` en memoria que alimenta a los clientes SSE (`{type:"pago"}` / `{type:"cobro"}`).

**Reglas del dominio fáciles de romper:**
- pey no permite anular un QR. «Cancelar» o «rayar» es solo local; un QR sigue siendo pagable hasta que expira y puede recibir varios pagos. Un pago a un QR cancelado o ya pagado se registra igual con `fueraDeTiempo: true` («QR anterior»). Un pago que llega a un QR que el timer local ya marcó `expirado` cuenta como pagado a tiempo.
- Webhook: verificar la firma sobre el **cuerpo sin procesar** antes de parsearlo; ignorar duplicados por `transactionId`; asociar el cobro por `codiQrId`. Se aceptan a propósito varias variantes de la URL (`/webhooks/pey`, con barra final, en singular).
- Privacidad: nunca guardar metadata del pagador (nombre, CLABE, cuenta, clave de rastreo). Solo se extrae el nombre del banco (`bancos.ts`).
- Restricciones de pey: `concept` de máximo 40 caracteres (`cleanConcept`), `expiration` ≥ 360 s, `numRef` de 1 a 7 dígitos, montos en pesos con máximo 2 decimales (`parseAmount`).
- Los límites de periodo (hoy, semana) los calcula el teléfono en su zona horaria y los manda como `desde`/`hasta` en ms; el turno abierto empieza en el último corte (lo define el servidor).

**Front (`src/`, React 19, sin router ni librería de estado):**
- `App.tsx` revisa la sesión → `PantallaPin` o la pantalla principal, y alterna entre las pantallas `Pantalla*` superpuestas.
- `useCaja.ts` es la máquina de estados de la caja (`Fase`: sin-cobro → cargando → listo → pagado/expirado/cancelado/error). Usa refs reflejadas del estado para que los callbacks de SSE y de timers lean valores actuales, y un contador de solicitudes para descartar respuestas de QR viejas. Después de un pago genera solo el siguiente QR con la misma tarifa a los 2 s. Si el SSE se cae, consulta cada 3 s y al reconectar recupera los pagos que no vio.
- `api.ts` duplica a mano los tipos `Cobro`/`Pago`/`Corte` del servidor; mantenlos sincronizados con `server/store.ts`.
- Los atajos (`atajos.ts`) y las preferencias (`preferencias.ts`: tema, nombre de la ruta) viven en `localStorage` con llaves versionadas (`cab.*.vN`) y migraciones desde versiones anteriores; sube la versión de la llave y migra en lugar de cambiar en su lugar la forma de lo guardado.
- Los estilos usan variables CSS en `tokens.css` (compartidas con la landing); `design/stitch-pantallas.html` es la referencia visual.

## Despliegue

Producción es https://cobroabordo.com, con Docker en un VPS. Después de hacer push a `main`, en el VPS:

```bash
cd /var/www/html/cobro-a-bordo && git pull && cd deploy && docker compose up -d --build
```

El `.env` de producción vive en `deploy/` en el VPS (no está en git). Los archivos de `public/` (íconos, aviso de privacidad, video de la demo) se copian tal cual a `dist/` y los sirve el propio servidor de Node.

## Variables de entorno

Obligatorias: `PEY_API_KEY`, `PEY_WEBHOOK_SECRET` (`whsec_…`), `DRIVER_PIN` (4 dígitos), `SESSION_SECRET`. Opcionales: `PORT` (8787), `DATA_DIR` (`./data`), `PEY_BASE_URL`, `QR_EXPIRATION` (mínimo 360), `MAX_AMOUNT` (5000; el front lo repite como `MONTO_MAXIMO` en `atajos.ts`), `WEB_ROOT`, `PEY_FAKE`.
