# Research: PWA + Imágenes por Platillo

**Fecha**: 2026-12-03

Decisiones técnicas resueltas antes de diseñar. Cada una responde a una duda
concreta de `spec.md` y se refleja en `data-model.md` y `contracts/`.

## R1 — ¿Cómo llega la imagen al servidor sin dependencias nuevas?

**Decisión**: data URL en base64 dentro del JSON que ya se envía en
`POST/PATCH /api/admin/platillos` (`imagen: "data:image/png;base64,..."`),
validado con zod y escrito a disco con `node:fs`.

**Opciones evaluadas**:

| Opción | Pros | Contras |
|---|---|---|
| `multipart/form-data` con multer | Estándar HTTP para archivos, streaming | **Dependencia nueva** (§22 la prohíbe sin justificación); exige parser propio o multer y otro helper en el cliente para no fijar `Content-Type: application/json` |
| **JSON + base64 (elegida)** | Cero dependencias; reutiliza `api()`, zod y el manejo de errores existente; fácil de probar con supertest `.send()` | ~33 % más de tamaño en la petición; requiere subir el límite del body-parser sólo en esa ruta |
| URL externa (pegar enlace) | Cero subida | No resuelve "subir" la imagen; depende de terceros y de enlaces que pueden morir |

**Por qué importa**: la constitución §IV y la regla §22 exigen verificar si la
funcionalidad se resuelve con lo existente antes de agregar una librería. El
cliente ya habla JSON con el backend y `FileReader` + `<canvas>` resuelven la
compresión sin librerías, así que multer sería complejidad innecesaria.

## R2 — ¿Dónde se guardan los archivos y cómo se sirven?

**Decisión**: `backend/uploads/platillos/<uuid>.<ext>` (fuera de git) servidos
por `express.static` montado en `/uploads` **antes** del bloque de la SPA, de
modo que funcionen también sin build de frontend (sólo API). La columna
`platillo.imagen` guarda la ruta pública `/uploads/platillos/...`.

**Detalles**:

- Nombre UUID generado por el servidor: sin path traversal ni colisiones, y
  permite cachear con `immutable` (un reemplazo usa un UUID nuevo, nunca se
  reescribe el mismo archivo).
- `mkdirSync(..., { recursive: true })` al iniciar: ausencia del directorio no
  rompe el arranque (FR-017).
- `.gitignore`: `backend/uploads/`.
- Proxy de Vite `/uploads → :3000`: sin esto las imágenes cargan en
  producción pero no en `npm run dev` (trampa prod-sí/dev-no).

**Alternativa descartada**: guardar el binario en MySQL (BLOB). Sobra para el
tamaño involucrado, no puede cachearse con `express.static` y complica las
consultas de listado (habría que hacer `SELECT` separado para no cargar blobs
en el catálogo).

## R3 — ¿Qué estrategia de error si el body supera el límite?

**Decisión**: `express.json({ limit: '1mb' })` montado **antes** del parser
global de 100 kB sólo para `/api/admin/platillos`, y una rama nueva en
`middleware/error.ts` para los errores de body-parser (413 →
`{code:'payload_grande'}`).

**Por qué importa**: hoy `errorHandler` no reconoce los errores de
body-parser y los convierte en 500 genérico (FR-016 exige código y mensaje
claros). El límite global de 100 kB se mantiene intacto para el resto de la
API: sólo la ruta de platillos admite payloads grandes.

## R4 — ¿Cómo se valida la imagen en el servidor?

**Decisión**: decodificar el base64 a `Buffer` y verificar la **firma mágica**
de los primeros bytes: `FF D8 FF` (JPEG), `89 50 4E 47` (PNG) o
`RIFF....WEBP` (WebP). La extensión del archivo se deriva de la firma, nunca
del MIME declarado ni del nombre del cliente. Límite ≤ 700 KB decodificado.

**Por qué importa**: FR-003/FR-004. Confiar en `data:image/<mime>` permitiría
subir un HTML o SVG con scripting servido desde el mismo origen (stored XSS
vía `/uploads/`). Validar firma + servir con `X-Content-Type-Options` (que
Express añade por defecto a los estáticos con `setHeaders` o el sniffing
desactivado por Content-Type explícito) cierra el vector.

## R5 — ¿Qué se cachea en el service worker y qué no?

**Decisión**: SW escrito a mano en `frontend/public/sw.js` (sin Workbox),
estrategia por prefijo de URL:

| Peticiones | Estrategia | Motivo |
|---|---|---|
| Navegaciones (`mode === 'navigate'`) | network-first → fallback a `/` cacheado | El shell debe abrir offline y React Router enruta por la URL |
| `/assets/*`, `/icons.svg`, `/favicon.svg`, iconos PWA | cache-first | Nombres hasheados por Vite: inmutables |
| `/uploads/*` | cache-first | UUID por archivo: inmutables (R2) |
| `/api/menu*`, `/api/auth/me` | network-first → fallback a caché | El menú y la sesión deben resolver offline (US4); siempre se intenta red para no servir datos viejos con red buena |
| El resto de `/api/*` y métodos ≠ GET | **sin interceptar** | Pedidos, pagos y cajería nunca deben servirse de caché |

**Por qué importa**: sin cachear `/api/auth/me`, al abrir offline el
`AuthProvider` recibiría error, quedaría sin sesión y mandaría al login — el
menú cacheado sería inalcanzable. Por eso ese endpoint sí entra en la caché y
por eso el logout debe borrarlo (FR-013), o un logout offline "reviviría" la
sesión al recargar.

## R6 — ¿Cómo se generan los iconos sin librerías de imagen?

**Decisión**: script propio `frontend/scripts/generar-iconos-pwa.mjs` que
rasteriza formas primitivas (rectángulo redondeado, elipse, cápsulas para
asa y vapor) mediante funciones de distancia firmadas con *supersampling* 4×,
y empequeñece con filtrado de caja; el PNG se escribe con `node:zlib`
(deflate + `zlib.crc32` para los chunks, verificado en Node 20). Salida:
`public/icono-192.png`, `icono-512.png`, `icono-maskable-512.png`,
`apple-touch-icon.png`, commiteada (no se genera en build).

**Alternativas descartadas**:

- `sharp` / `@resvg/resvg-js` / `canvas`: dependencias nativas nuevas (§22).
- Rasterizar el `favicon.svg` actual: es una forma con filtros y máscaras
  imposible de reproducir sin un rasterizador SVG.
- Usar sólo SVG en el manifest: iOS no acepta SVG para `apple-touch-icon`.

**Diseño**: cuadrado redondeado verde `#1E7A46` con taza de café blanca
(asa a la derecha, tres líneas de vapor). El maskable añade 20 % de zona
segura; el apple-touch-icon lleva fondo opaco completo (iOS ignora la
transparencia).

## R7 — ¿Cuándo se registra el service worker?

**Decisión**: `frontend/src/lib/pwa.ts` con `registrarServiceWorker()`
invocado desde `main.tsx` sólo bajo `import.meta.env.PROD` y con
`'serviceWorker' in navigator`. No hay auto-recarga al llegar una versión
nueva: `skipWaiting + clients.claim` y la próxima recarga toma el SW nuevo.

**Por qué importa**: registrar en desarrollo con Vite deja la caché de
assets sirviendo código viejo entre recargas y confunde el flujo de trabajo
(FR-012). La versión de la caché se incrementa manualmente en `sw.js` ante
cambios de estrategia.

## R8 — ¿Cómo se comprime la imagen en el cliente?

**Decisión**: `frontend/src/lib/imagen.ts` → `comprimirImagen(file)`: valida
tipo (`image/jpeg|png|webp`) y peso original (≤ 5 MB), dibuja en un
`<canvas>` escalado a 1024 px de lado máximo y exporta con
`canvas.toDataURL('image/webp', 0.8)`; si el navegador no emite WebP (Safari
antiguo) detecta que el prefijo no es `data:image/webp` y reintenta con
`image/jpeg`. Devuelve el data URL para el body del JSON.

**Por qué importa**: FR-007. Sin compresión, una foto del celular (3–8 MB)
generaría un body JSON enorme que chocaría con el límite de 1 MB y con la
experiencia en red móvil. Los tests mockean esta función porque jsdom no
implementa `<canvas>`.

## R9 — ¿Cómo se prueba todo sin romper la suite?

**Decisión**: pruebas de integración nuevas en
`backend/tests/integration/platillos-imagen.test.ts` (patrón existente: login
con cuentas del seed, datos `test-*`, limpieza en `afterAll` que además borra
los archivos creados); `spa.test.ts` ampliado con el fixture `sw.js` +
`manifest.webmanifest` para verificar content-type y que no caen al fallback
SPA; frontend con `frontend/src/pwa/pwa.test.ts` (manifest, mágicas PNG,
registro del SW) y mock de `comprimirImagen` en `PlatillosPage.test.tsx`.

**Por qué importa**: las pruebas de integración comparten BD y corren en
serie; escribir en `uploads/` desde las pruebas exige limpieza explícita para
no dejar residuos entre corridas.

## R10 — Riesgo de disco efímero en hosting

**Decisión**: aceptar y documentar. En servicios gratis con disco efímero
(p. ej. Render) los archivos de `uploads/` desaparecen al redesplegar y las
rutas de la BD quedan apuntando a un 404; la UI ya degrada al ícono de
categoría (FR-009), así que la app sigue funcionando y el admin puede volver
a subir la imagen.

**Por qué importa**: es un límite operativo del hosting, no del diseño; queda
anotado para que la patrocinadora lo sepa antes del despliegue.
