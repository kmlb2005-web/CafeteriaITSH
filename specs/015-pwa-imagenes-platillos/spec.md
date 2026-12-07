# Feature Specification: PWA Instalable + Imágenes por Platillo

**Feature Branch**: `015-pwa-imagenes-platillos`

**Created**: 2026-12-03

**Status**: Draft

**Input**: User description: "Quiero que sea una PWA el sistema además de que
el administrador pueda agregar imágenes en cada platillo que suba. El admin
sube la imagen desde el catálogo de platillos y el cliente la ve en el menú
del día. La app debe instalarse en el celular y abrir sin conexión mostrando
el último menú consultado; pedidos y pagos siguen requiriendo red. Sin
dependencias nuevas."

## User Scenarios & Testing *(mandatory)*

### User Story 1 — El administrador agrega una imagen a cada platillo (Priority: P1)

Como administradora, quiero subir una imagen desde el catálogo de platillos
(`/admin/platillos`) al crear o editar un platillo, para que el producto
muestre su foto y el alumno reconozca lo que va a pedir.

**Why this priority**: es el valor central pedido: sin subida no hay imagen
que mostrar; la PWA puede existir sin fotos pero el catálogo incompleto no
resuelve lo que se pidió. Es además prerequisito de US2 (la imagen debe
existir antes de poder verse ni cachearse).

**Independent Test**: puede probarse sin interfaz: `POST /api/admin/platillos`
con `imagen: "data:image/png;base64,…"` crea el platillo, escribe el archivo
en `uploads/platillos/` y devuelve `imagen: "/uploads/platillos/<uuid>.png"`;
`GET /api/menu` incluye esa misma `imagen` en el renglón; sin imagen la
respuesta trae `imagen: null`.

**Acceptance Scenarios**:

1. **Given** el admin en `/admin/platillos`, **When** elige un archivo JPG/PNG/WebP
   válido en «Imagen», **Then** aparece una vista previa en el formulario y al
   guardar el platillo la imagen queda asociada (201 o 200) y visible en el
   catálogo.
2. **Given** un platillo con imagen, **When** el admin lo edita y presiona
   «Quitar imagen», **Then** el campo `imagen` se envía como `null`, la columna
   queda vacía, el archivo deja de servirse y el catálogo muestra el ícono de
   categoría en su lugar.
3. **Given** el formulario de platillo, **When** se elige un archivo que no es
   imagen o pesa más del límite, **Then** no se hace la petición y aparece un
   mensaje claro en español (validación local en el cliente).
4. **Given** un payload con una firma de archivo inválida (p. ej.
   `data:text/html;base64,…`), **When** llega al servidor, **Then** responde 400
   con `{ error: { code, message } }` y **no** escribe ningún archivo.
5. **Given** un platillo con imagen, **When** el admin sube una imagen nueva,
   **Then** el archivo anterior se elimina del disco (no quedan huérfanos).
6. **Given** un platillo sin imagen, **When** el alumno consulta `/menu`,
   **Then** la tarjeta muestra el ícono de categoría actual (sin regresión).

---

### User Story 2 — El alumno ve la imagen en el menú del día (Priority: P1)

Como alumno, quiero ver la foto de cada platillo en `/menu` para decidir
rápidamente durante el receso.

**Why this priority**: completa el valor de US1 para el usuario final; sin
ella la imagen sólo la vería el admin y el requerimiento no se cumpliría.

**Independent Test**: `GET /api/menu` (con sesión) devuelve cada renglón con
`imagen` (ruta `/uploads/...` o `null`); la tarjeta de `MenuPage` renderiza un
`<img>` cuando hay imagen y conserva el ícono cuando no.

**Acceptance Scenarios**:

1. **Given** un menú con platillos que tienen imagen, **When** el alumno abre
   `/menu`, **Then** cada tarjeta muestra la foto con `loading="lazy"` y texto
   alternativo con el nombre del platillo.
2. **Given** un platillo sin imagen, **When** se renderiza su tarjeta, **Then**
   se muestra el ícono de categoría (comportamiento actual sin cambios).
3. **Given** una imagen que no carga (404/ruta rota), **When** falla el `onError`
   del `<img>`, **Then** la tarjeta cae al ícono de categoría en lugar de
   mostrar un icono roto.

---

### User Story 3 — La app se instala como PWA (Priority: P2)

Como alumno, quiero agregar el sistema a la pantalla de inicio de mi celular
para abrirlo como una aplicación, sin barra de navegador.

**Why this priority**: es lo pedido en el título del trabajo; no bloquea el
valor de US1/US2 pero sin manifest e iconos no hay instalación.

**Independent Test**: `frontend/public/manifest.webmanifest` existe con `name`,
`start_url`, `scope`, `display: standalone`, `theme_color` y al menos 4 iconos
(192, 512, maskable 512, apple-touch-icon 180) con PNG válido; `index.html`
enlaza el manifest, `theme-color` y `apple-touch-icon`.

**Acceptance Scenarios**:

1. **Given** la app desplegada sobre HTTPS, **When** el navegador evalúa el
   manifest, **Then** ofrece «Instalar aplicación» / «Agregar a pantalla de
   inicio» con el nombre y el icono verdes.
2. **Given** la app instalada, **When** el alumno la abre, **Then** arranca en
   `display: standalone` con `theme_color #1E7A46` en la barra del sistema.

---

### User Story 4 — Menú disponible sin conexión (Priority: P2)

Como alumno, quiero que al abrir la app sin internet se muestre el último menú
del día consultado (con sus imágenes), para poder revisarlo aunque la red
fallen; sé que para confirmar el pedido necesito conexión.

**Why this priority**: es la mitad "offline" del pedido ("PWA"); requiere US3
(service worker) y US2 (imágenes cacheables).

**Independent Test**: con el service worker instalado y la app abierta una vez
con red, `GET /api/menu` se sirve desde caché cuando la red falla; el resto de
`/api/*` nunca se cachea (los pedidos fallan con el mensaje de sin conexión
existente).

**Acceptance Scenarios**:

1. **Given** la app abierta con red al menos una vez, **When** el alumno la
   recarga sin conexión, **Then** ve el shell de la app y el último menú con
   imágenes (network-first con fallback a caché para `/api/menu`).
2. **Given** la app sin conexión, **When** el alumno intenta confirmar un
   pedido, **Then** ve el mensaje de error de conexión existente (sin
   promesas de pedidos offline).
3. **Given** el alumno cierra sesión, **When** se procesa el logout, **Then**
   se borra de la caché la respuesta de `/api/auth/me` (un logout offline no
   puede "revivir" la sesión al recargar).
4. **Given** una versión nueva del service worker, **When** se activa, **Then**
   se eliminan las cachés de versiones anteriores (sin acumulación).

---

## Requirements *(mandatory)*

### Functional

- **FR-001**: `POST /api/admin/platillos` acepta un campo opcional `imagen`
  (data URL `data:image/(jpeg|png|webp);base64,...`) además de los campos
  actuales.
- **FR-002**: `PATCH /api/admin/platillos/:id` acepta `imagen` (reemplaza) y
  `imagen: null` (quita); ambos casos actualizan el disco de forma consistente
  con la columna (reemplazar borra el archivo anterior; quitar borra columna y
  archivo).
- **FR-003**: el servidor valida la **firma mágica** del archivo decodificado
  (JPEG, PNG o WebP) y no confía en el MIME declarado; rechaza con 400 sin
  escribir archivos.
- **FR-004**: el servidor limita el tamaño decodificado (≤ 700 KB) y el
  body-parser de la ruta (1 MB); excede → 413 con `{code:'payload_grande'}`.
- **FR-005**: los archivos se guardan en `uploads/platillos/<uuid>.<ext>` con
  nombre generado por el servidor (nunca el nombre del cliente) y se sirven
  desde `GET /uploads/...` con el mismo origen que la API.
- **FR-006**: `GET /api/menu` y `GET /api/admin/menu` incluyen `imagen` por
  renglón (ruta pública o `null`); `GET /api/admin/platillos` la incluye por
  platillo.
- **FR-007**: el frontend comprime la imagen en el navegador (máx. 1024 px de
  lado, WebP calidad 0.8 con respaldo JPEG) antes de enviarla, y valida tipo y
  tamaño antes de hacer la petición.
- **FR-008**: `/admin/platillos` ofrece campo de archivo con vista previa,
  miniatura en la lista del catálogo y botón «Quitar imagen» al editar.
- **FR-009**: `/menu` muestra la imagen en la tarjeta (`loading="lazy"`,
  `alt` con el nombre, fallback al ícono de categoría si no hay imagen o si
  falla la carga). El **menú del día del admin** (`/admin/menu`) también
  muestra la miniatura de cada renglón y una vista previa del platillo elegido
  antes de publicarlo, con el mismo fallback.
- **FR-010**: existe `manifest.webmanifest` con identidad de la app (es-MX),
  `display: standalone`, colores de la marca (`#1E7A46` / `#F6F1E9`) y 4
  iconos PNG generados por el proyecto (192, 512, maskable 512,
  apple-touch-icon 180).
- **FR-011**: `index.html` enlaza el manifest, `theme-color` y
  `apple-touch-icon`, y usa `lang="es"`.
- **FR-012**: service worker propio (sin Workbox) registrado sólo en
  producción: cache-first para assets estáticos y `/uploads/*`, network-first
  con fallback para `/api/menu*` y `/api/auth/me`, **sin caché** para el resto
  de `/api` ni para métodos distintos de GET.
- **FR-013**: al activarse una versión nueva del SW se eliminan las cachés
  anteriores; el logout borra la entrada de `/api/auth/me`.
- **FR-014**: el proxy de Vite en desarrollo incluye `/uploads` (las imágenes
  deben cargar también en `npm run dev`).

### Key References

- **FR-015**: sin dependencias nuevas en `backend/package.json` ni
  `frontend/package.json` (§22): sin multer, sin vite-plugin-pwa, sin Workbox.
- **FR-016**: respuestas de error con el formato exacto
  `{ "error": { "code", "message" } }` (§15), incluidos los errores nuevos
  de validación de imagen y de payload.
- **FR-017**: `uploads/` queda fuera de git (`.gitignore`) y su ausencia no
  rompe el arranque (el directorio se crea al iniciar).

## Assumptions

- El hosting sirve la app por HTTPS en producción (requisito §13 ya
  existente); en desarrollo localhost cuenta como contexto seguro para el SW.
- En hosting con disco efímero los archivos subidos se pierden al redesplegar
  (aceptado por la patrocinadora; queda documentado en research.md).
- Las imágenes de ejemplo del seed (`002_seed_inicial.sql`) no se añaden: los
  platillos sembrados quedan con `imagen = null` y muestran el ícono.
- "Sin conexión" significa sólo lectura del último menú: no hay cola de
  pedidos offline ni sincronización diferida.
- El límite de 700 KB decodificado es suficiente para una foto de platillo
  comprimida a 1024 px; si un cliente envía más, se rechaza (no se redimensiona
  en el servidor).

## Out of Scope

- Imágenes en el carrito, la confirmación del pedido o "mis pedidos".
- Galería múltiple por platillo, recorte en el servidor o editor de imágenes.
- Subida por `multipart/form-data` (requiere multer, §22).
- Notificaciones push, cola de pedidos offline, sincronización diferida.
- Imágenes para los platillos del seed.
