# Tasks: PWA Instalable + Imágenes por Platillo

**Input**: Design documents from `/specs/015-pwa-imagenes-platillos/`

**Prerequisites**: plan.md (required), spec.md (required for user stories),
research.md, data-model.md, contracts/platillos-imagen-api.md

**Tests**: la spec los solicita explícitamente (FR-001…FR-014): cada historia
cierra con sus pruebas antes de pasar a la siguiente.

**Organization**: tasks grouped by user story (US1 subida+visualización, US2
menú, US3 PWA instalable, US4 offline) to enable independent implementation
and testing.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: parallel (different files, no dependencies)
- **[Story]**: US1, US2, US3, US4
- Rutas exactas: `backend/` y `frontend/` en la raíz del repositorio.

---

## Phase 1: Setup

**Purpose**: base verde y punto de partida

- [x] T001 Ejecutar `node scripts/verify.mjs` y anotar el conteo de archivos
      y pruebas como línea base (referencia 35 archivos / 213 pruebas:
      backend 13/113, frontend 22/100) — HECHO 2026-12-03: todo verde

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: esquema y contrato base antes de cualquier historia

- [x] T002 Crear `migrations/005_imagen_platillo.sql` con
      `ALTER TABLE platillo ADD COLUMN imagen VARCHAR(255) NULL AFTER
      descripcion` (data-model.md) y la nota en `migrations/README.md`;
      aplicar con `cd backend && npm run migrate` — HECHO 2026-12-03
- [x] T003 [P] Crear `backend/src/config/uploads.ts`
      (`RUTA_UPLOADS = process.cwd()/uploads`, `mkdirSync` recursivo al
      importar) y agregar `backend/uploads/` a `.gitignore` (research R2)
- [x] T004 [P] Crear `backend/src/services/imagenes.service.ts`:
      `guardarImagen(dataUrl)` (decode → firma mágica JPEG/PNG/WebP → ≤700 KB
      → escribe UUID) y `borrarImagen(ruta)` best-effort (research R4,
      FR-003/FR-004)
- [x] T005 [P] Montar `express.static(RUTA_UPLOADS)` en `backend/src/app.ts`
      **antes** del bloque SPA y montar `express.json({ limit: '1mb' })`
      scoped a `/api/admin/platillos` antes del parser global de 100 kB
      (research R3)
- [x] T006 Agregar la rama de errores de body-parser en
      `backend/src/middleware/error.ts` (413 → `payload_grande`, 400 →
      `validacion`, formato §15 exacto)
- [x] T007 Ampliar `backend/src/types/domain.ts`: `Platillo.imagen:
      string | null` e `ItemMenu.imagen: string | null` (`ItemMenuAdmin` la
      hereda)

**Checkpoint**: esquema aplicado, servicio de imágenes y estáticos montados —
puede arrancar US1

---

## Phase 3: User Story 1 — El administrador agrega una imagen a cada platillo (P1) — MVP

**Goal**: subida validada, persistencia consistente y UI de catálogo con
imagen.

**Independent Test**: `cd backend && npx vitest run tests/integration/platillos-imagen.test.ts`
y `cd frontend && npx vitest run src/pages/admin/PlatillosPage.test.tsx`
en verde.

### Backend

- [x] T008 [US1] Ampliar `esquemaPlatilloCrear` y `esquemaPlatilloEditar` en
      `backend/src/controllers/admin-menu.controller.ts` con `imagen`
      (data URL opcional o `null`) según contracts §1–§2
- [x] T009 [US1] Ampliar `platillos.service.ts` (`SELECT` con `imagen`,
      `crearPlatillo`/`editarPlatillo` con guardar/borrar archivo:
      reemplazar borra el anterior, `null` borra columna y archivo, y si el
      UPDATE da 404 se borra el recién escrito) — FR-002, research R2
- [x] T010 [US1] Ampliar `menu.service.ts` para traer `p.imagen` en
      `SELECT_RENGLON` (admin y cliente) — FR-006
- [x] T011 [US1] Crear `backend/tests/integration/platillos-imagen.test.ts`:
      201 con imagen + archivo en disco + ruta en BD; 400 firma inválida sin
      archivo; 413 payload >1 MB; PATCH reemplaza (borra anterior); PATCH
      `imagen:null` (borra archivo); GET `/api/menu` incluye `imagen`; GET
      `/uploads/...` 200; 401/403 sin cambios; limpieza de archivos y filas en
      `afterAll` (research R9) — 13 pruebas en verde
- [x] T012 [US1] Ampliar `backend/tests/integration/spa.test.ts` + fixture
      (`sw.js`, `manifest.webmanifest`): content-type correctos y 404 JSON
      para `/uploads/faltante.png` (no cae al fallback SPA)

### Frontend

- [x] T013 [P] [US1] Crear `frontend/src/lib/imagen.ts`
      (`comprimirImagen(file)`: valida tipo/peso, canvas a 1024 px, WebP 0.8
      con respaldo JPEG; mensajes en español) — FR-007, research R8
- [x] T014 [US1] Ampliar `frontend/src/pages/admin/PlatillosPage.tsx`: campo
      de archivo con vista previa, «Quitar imagen» al editar, `imagen` en
      POST/PATCH, miniatura en la lista — FR-008
- [x] T015 [P] [US1] Agregar `imagen` a las interfaces `Platillo` locales de
      `PlatillosPage.tsx` y `MenuDelDiaPage.tsx`
- [x] T016 [US1] Ampliar `frontend/src/pages/admin/PlatillosPage.test.tsx`
      (mock de `comprimirImagen` y `URL.createObjectURL`: preview, payload con
      `imagen`, quitar envía `null`) — 9 pruebas en verde

**Checkpoint**: US1 completa — subir, reemplazar, quitar y servir verificado

---

## Phase 4: User Story 2 — El alumno ve la imagen en el menú del día (P1)

**Goal**: foto en la tarjeta con fallback seguro.

**Independent Test**: `cd frontend && npx vitest run src/pages/menu/MenuPage.test.tsx`
y el caso de `GET /api/menu` en `platillos-imagen.test.ts` en verde.

- [x] T017 [US2] Ampliar `frontend/src/pages/menu/MenuPage.tsx`: banner de
      imagen `h-32 object-cover` con `loading="lazy"`, `alt` con el nombre y
      `onError` → `IconoChip` (FR-009); sin imagen se conserva el ícono actual
      (tarjeta extraída a `TarjetaMenu` para manejar el fallback)
- [x] T018 [US2] Ampliar `frontend/src/pages/menu/MenuPage.test.tsx`: imagen
      presente (renderiza `<img>`), ausente (ícono) y `onError` (fallback) —
      FR-009 — 10 pruebas en verde
- [x] T018b [US2] Mostrar también la foto en el **menú del día del admin**
      (`/admin/menu`, `MenuDelDiaPage.tsx`): miniatura `h-11 w-11` por renglón
      y vista previa del platillo elegido en «Agregar al menú», con fallback a
      `IconoChip`; 3 pruebas nuevas (9 en verde en `MenuDelDiaPage.test.tsx`) —
      FR-009

**Checkpoint**: US2 completa — el alumno ve la foto

---

## Phase 5: User Story 3 — La app se instala como PWA (P2)

**Goal**: manifest + iconos + enlaces en index.html.

**Independent Test**: `cd frontend && npx vitest run src/pwa/pwa.test.ts`
(manifest completo, PNGs con mágica) en verde.

- [x] T019 [P] [US3] Crear `frontend/scripts/generar-iconos-pwa.mjs`
      (rasterizador SDF + encoder PNG con `node:zlib`, research R6) y el
      script `iconos:pwa` en `frontend/package.json`; generar y commitear
      `public/icono-192.png`, `icono-512.png`, `icono-maskable-512.png`,
      `apple-touch-icon.png` — FR-010
- [x] T020 [P] [US3] Crear `frontend/public/manifest.webmanifest` (identidad
      es-MX, standalone, `#1E7A46`/`#F6F1E9`, 4 iconos) — FR-010
- [x] T021 [US3] Ampliar `frontend/index.html`: `lang="es"`, manifest,
      `theme-color`, `apple-touch-icon`, `meta description` — FR-011
- [x] T022 [US3] Crear `frontend/src/pwa/pwa.test.ts` (campos requeridos del
      manifest, mágicas PNG de los 4 iconos)

**Checkpoint**: US3 completa — instalable desde el navegador

---

## Phase 6: User Story 4 — Menú disponible sin conexión (P2)

**Goal**: shell + menú + imágenes offline, API sensible nunca cacheada.

**Independent Test**: revisión manual con `npm run build` + backend sirviendo
`dist` (DevTools → Application → Service Workers / Cache Storage) y los tests
unitarios del registro en verde.

- [x] T023 [US4] Crear `frontend/public/sw.js` (caché `cafeteria-v1`,
      precache del shell, navigate network-first → `/`, assets y `/uploads/*`
      cache-first, `/api/menu*` y `/api/auth/me` network-first, resto de API
      sin interceptar, `skipWaiting + clients.claim`, limpieza en `activate`) —
      FR-012/FR-013, research R5
- [x] T024 [P] [US4] Crear `frontend/src/lib/pwa.ts`
      (`registrarServiceWorker()` sólo con `import.meta.env.PROD` y
      `'serviceWorker' in navigator`) y llamarlo desde `main.tsx` — FR-012,
      research R7
- [x] T025 [US4] Borrar la entrada `/api/auth/me` de la caché en
      `cerrarSesion` (`frontend/src/lib/auth.tsx`, guard con `'caches' in
      window`) — FR-013
- [x] T026 [P] [US4] Agregar `'/uploads': 'http://localhost:3000'` al proxy de
      `frontend/vite.config.ts` — FR-014
- [x] T027 [US4] Agregar a `frontend/src/pwa/pwa.test.ts` el caso de
      `registrarServiceWorker()` (registra en PROD con soporte; no registra
      sin soporte) — 19 pruebas en verde

**Checkpoint**: US4 completa — app instalable y menú offline

---

## Phase 7: Polish & Cross-Cutting Concerns

- [x] T028 Actualizar `.specify/feature.json` a
      `specs/015-pwa-imagenes-platillos`
- [x] T029 Actualizar el conteo de archivos/pruebas en `AGENTS.md` y la nota
      de `migrations/README.md` si falta
- [x] T030 Ejecutar `node scripts/verify.mjs` en verde (gate final) y
      actualizar el conteo real en tasks.md — backend 14/130, frontend
      23/130 (total 37 archivos / 260 pruebas)

---

## Dependencies & Execution Order

- **Phase 1 → Phase 2 → Phase 3/4**: US1 bloquea a US2 (sin imagen en la BD
  no hay nada que mostrar) y ambas dependen de T002–T007.
- **US3 es independiente** de US1/US2 (puede hacerse en paralelo tras Phase 1);
  **US4 depende de US3** (necesita el SW registrado) y de US2 para tener
  imágenes que cachear.
- **Paralelo**: T003/T004/T005 entre sí; T013/T015; T019/T020; T024/T026.

## Notes

- Pruebas de integración en serie, usuarios `test-*@example.com`, limpieza en
  `afterAll` — aquí además borrar los archivos de `uploads/` creados (R9).
- jsdom no implementa `<canvas>`: los tests mockean `comprimirImagen` y
  `URL.createObjectURL` en vez de ejercitarlos.
- Sin dependencias nuevas (§22): si alguna fase parece necesitar una, revisar
  `research.md` antes de agregarla.
- Commits pequeños con mensajes en español.
