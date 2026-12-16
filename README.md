# Cobro a Bordo

PWA para cobrar el pasaje con **CoDi** en taxis y combis. El celular va en el tablero y funciona como caja:
el chofer toca una tarifa, aparece un **QR de cobro real generado con el API de pey**, el pasajero paga desde la
app de su banco y la pantalla se pone verde en cuanto llega el webhook de confirmación.

Proyecto para el **Hackatón México 2026**. Sitio: **https://cobroabordo.com** · App: **https://cobroabordo.com/app/**

**Video de la demo:** https://cobroabordo.com/demo.mp4 (también en la portada, sección «Demo»).

> Cobro a Bordo usa CoDi a través del API de pey. No es un producto oficial de pey ni de Banco de México.

---

## Cómo probarlo

1. Abre **https://cobroabordo.com/app/** en el celular o en la computadora (la portada https://cobroabordo.com explica el producto). Para instalarla como app: menú del navegador → «Agregar a pantalla de inicio».
2. Entra con el **PIN de prueba: `5314`**.
3. La caja arranca en espera («Nada por cobrar · toca un atajo»). Toca un atajo, por ejemplo «★ Viaje local $5.00», y aparece un QR CoDi real.
   - Toca otro atajo para cambiar la tarifa.
   - Usa **− / +** para cobrar a varios pasajeros en un solo QR (tarifa × pasajeros).
   - **Monto libre** abre un teclado: los dígitos entran como centavos (`1 0 0` = $1.00). Arriba de $1,000.00 pide confirmar dos veces.
4. Escanea el QR desde la app de tu banco (CoDi) y paga. **El cobro es real.** Sugerimos Monto libre con **$1.00**.
   > **Cuenta destino de la demo:** mientras pey autoriza la cuenta bancaria propia del proyecto (en revisión), los cobros se depositan en la cuenta de prueba que pey proporciona («CoDi Banco Test», en STP). Al quedar autorizada, basta con poner en el servidor la API key conectada a esa cuenta (`PEY_API_KEY`, y `PEY_WEBHOOK_SECRET` si cambia); el código no cambia.
5. Al confirmarse el pago, la pantalla muestra **«Pagado #código»** en verde, vibra y suena. A los 2 s genera sola el siguiente QR con la misma tarifa, y el pago aparece en **Pagos recientes**: desliza para recorrerlos y toca dos veces para ocultarlos.
6. Para **quitar un QR**, ráyalo con el dedo; un toque simple muestra la ayuda. Un QR quitado y luego pagado se registra como «QR anterior».
7. Menú ☰ → **Corte de caja** (con PIN): total cobrado del turno, de hoy o de 7 días; desglose por tarifa; lista de pagos; *Compartir* (texto para WhatsApp) y *CSV*. **Hacer corte** guarda el turno en el historial y abre uno nuevo; en «Cortes» se consultan los anteriores.
8. Menú ☰: **Mis atajos** (agregar, editar, reordenar arrastrando; los primeros 4 salen en pantalla), **Configuración** (protegida con PIN), **Tema** (automático, claro u oscuro) y **Salir**.

---

## Cómo funciona

```
Chofer (PWA)                 Servidor Cobro a Bordo                    pey / CoDi
────────────                 ──────────────────────                    ──────────
toca tarifa ──POST /api/cobros──▶ valida monto, concepto ──POST /codi/qr──▶ crea QR (Banxico)
            ◀────── qrString ────  guarda cobro pendiente ◀── id + qrString ─┘
dibuja QR                                                         pasajero paga en su banco
            ◀── SSE "pago" ─────  verifica firma, marca pagado ◀── POST /webhooks/pey ─┘
pantalla verde, vibración, sonido      (Standard Webhooks)
```

- **Crear cobro:** `POST https://api.pey.mx/codi/qr` con `amount` en pesos, `concept` (≤40 caracteres, lo ve quien paga), `expiration` de 360 s (el mínimo de pey) y un `numRef` aleatorio de 1 a 7 dígitos.
- **Webhook:** `POST /webhooks/pey` verifica la firma `webhook-signature` con la librería oficial de **Standard Webhooks** sobre el cuerpo sin procesar (también rechaza firmas viejas, de más de 5 min). Ignora duplicados por `transactionId`, asocia el pago por `codiQrId` y lo empuja a la pantalla.
- **Tiempo real:** Server-Sent Events (`/api/eventos`) con ping cada 15 s. Si la conexión se cae, la app consulta cada 3 s y al reconectar recupera los pagos que no vio.
- **Casos de borde:**
  - pey no permite anular un QR, así que «quitar» es local. Si alguien paga un QR quitado, el pago se registra igual y se marca «QR anterior».
  - Un QR acepta varios pagos mientras no expire: cada uno se registra una vez.
  - Si el pago llega justo cuando el QR expiraba, cuenta como pagado a tiempo.

## Seguridad y privacidad

- La API key y el secreto del webhook **solo existen en variables de entorno del servidor**: nunca en el front ni en git.
- Acceso del chofer con **PIN de 4 dígitos** y cookie de sesión firmada (`HttpOnly`, `Secure`, `SameSite=Strict`).
- Límites de peticiones: 10 intentos de PIN cada 10 min por IP, y 20 QR por minuto por IP (60 en total), para no generar carga artificial sobre el API.
- **Del pagador no se guarda nombre, CLABE ni cuenta.** De la metadata del webhook solo se extrae el nombre del banco. Aviso de privacidad: [`/privacidad.html`](https://cobroabordo.com/privacidad.html).
- **Sin concentración de pagos:** cada instalación cobra a la cuenta del titular de su propia API key. Para muchos choferes, cada uno tendría su propia cuenta en pey (el API acepta `bankAccountId` por QR).

## Stack

- **Landing:** `index.html` estático (portada en `/`), con los mismos tokens de diseño que la app.
- **Front:** Vite + React + TypeScript en `/app/` (`app/index.html`), PWA instalable (manifest + service worker, pantalla completa, funciona sin conexión para la interfaz, Wake Lock para que la pantalla no se apague).
- **Back:** Node 24 + [Hono](https://hono.dev), un solo proceso. Historial **sin límite** en archivos JSONL de solo agregar: `data/pagos.jsonl` (pagos) y `data/cortes.jsonl` (cortes de caja).
- **Despliegue:** Docker en un VPS. El contenedor escucha solo en `127.0.0.1:8787` y el HTTPS lo pone nginx con Let's Encrypt.

```
server/   API, webhook, SSE, cliente de pey, pruebas (node:test)
src/      PWA: pantallas, estado de la caja (useCaja), estilos con los tokens del diseño
deploy/   docker-compose, configuración de nginx y Caddy (opcional)
design/   exportación de Stitch usada como referencia visual
scripts/  cobro-prueba.ts: crea un QR real desde la terminal
```

## Desarrollo local

```bash
npm install
npm run dev:fake          # backend con pey SIMULADO (PIN 1234), nada es real
npx vite                  # landing en http://localhost:5173 y app en /app/
npm test                  # pruebas del servidor (firma, duplicados, expiración, privacidad)
npm run typecheck
```

En modo simulado, `POST /api/dev/pagar/<id>` simula el webhook de pago. Esa ruta solo existe con `PEY_FAKE=1`, y el servidor se niega a arrancar así si `NODE_ENV=production`.

Para probar contra pey real: copia `.env.example` a `.env`, llena las variables y corre `npm run dev:server`.
`npx tsx --env-file=.env scripts/cobro-prueba.ts 1` dibuja en la terminal un QR real de $1.00.

| Variable | Descripción |
|---|---|
| `PEY_API_KEY` | API key de pey (portal.pey.mx → Desarrollador) |
| `PEY_WEBHOOK_SECRET` | Secreto `whsec_…` del webhook (se muestra una sola vez) |
| `DRIVER_PIN` | PIN del chofer, **4 dígitos** |
| `SESSION_SECRET` | Cadena aleatoria larga: `openssl rand -hex 32` |

## Despliegue

```bash
git clone … && cd cobro-a-bordo/deploy
nano .env                                  # mismas variables de la tabla
docker compose up -d --build               # app en 127.0.0.1:8787
sudo cp nginx-cobroabordo.conf /etc/nginx/sites-available/cobroabordo.conf
sudo ln -s /etc/nginx/sites-available/cobroabordo.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d cobroabordo.com -d www.cobroabordo.com --redirect
```

En pey, el webhook apunta a `https://cobroabordo.com/webhooks/pey`.
En un VPS sin otro servidor web puedes usar Caddy en su lugar: `DOMINIO=… docker compose --profile caddy up -d --build`.

---

## Declaración de componentes previos y de terceros

**Componentes previos:** ninguno. Todo el código, el diseño y la integración con CoDi se crearon durante el Periodo de Construcción del Hackatón (el repositorio inicia el 10 de diciembre de 2026). El diseño de pantallas se hizo en Google Stitch para este proyecto.

**Software de terceros** (se usa conforme a sus licencias; no se modificó):

| Componente | Uso | Licencia |
|---|---|---|
| [Hono](https://hono.dev) y @hono/node-server | Servidor HTTP, SSE | MIT |
| [standardwebhooks](https://github.com/standard-webhooks/standard-webhooks) | Verificación de firma del webhook de pey | MIT |
| [qrcode](https://github.com/soldair/node-qrcode) | Dibujar el QR a partir del `qrString` de pey | MIT |
| React y React DOM | Interfaz | MIT |
| Vite, @vitejs/plugin-react, vite-plugin-pwa (Workbox) | Compilación y service worker | MIT |
| [Red Hat Text](https://fonts.google.com/specimen/Red+Hat+Text), [Radio Canada Big](https://fonts.google.com/specimen/Radio+Canada+Big) vía Fontsource | Tipografía | SIL OFL 1.1 |
| [Material Symbols](https://github.com/google/material-design-icons) | Íconos | Apache 2.0 |
| TypeScript, tsx | Herramientas de desarrollo | Apache 2.0 / MIT |

**Servicios:** API de pey (cobros CoDi), Hetzner (servidor), Let's Encrypt (certificado), Cloudflare (DNS).

**Herramientas de IA:** se usaron asistentes de IA como apoyo en la programación. Las reglas lo permiten sin obligación de declararlo; lo mencionamos por transparencia.

No se usan datos reales de terceros en el repositorio, las demos ni el video.
