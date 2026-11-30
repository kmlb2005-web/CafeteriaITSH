# Tasks: Aviso de Privacidad — Lectura, Consentimiento y Consulta

**Input**: Design documents from `/specs/014-aviso-privacidad/`

**Prerequisites**: plan.md (required), spec.md (required for user stories),
research.md, data-model.md, contracts/politicas-api.md

**Tests**: la spec los solicita explícitamente (FR-002…FR-008): cada historia
cierra con sus pruebas antes de pasar a la siguiente.

**Organization**: tasks grouped by user story (US1, US2, US3) to enable
independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: parallel (different files, no dependencies)
- **[Story]**: US1, US2, US3
- Rutas exactas: `backend/` y `frontend/` en la raíz del repositorio.

---

## Phase 1: Setup

**Purpose**: base verde y punto de partida

- [x] T001 Ejecutar `node scripts/verify.mjs` y anotar el conteo de archivos y
      pruebas como línea base (referencia 31 archivos / 191 pruebas)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: esquema y contrato base antes de cualquier historia

- [x] T002 Crear `migrations/003_politica_privacidad.sql` con
      `politica_privacidad` y `consentimiento_privacidad` (data-model.md),
      la siembra idempotente del borrador v1 y la nota en
      `migrations/README.md`; aplicar con `cd backend && npm run migrate`
- [x] T003 Crear `backend/src/services/privacidad.service.ts`
      (`politicaVigente()`, `listarConsentimientos()`) +
      `backend/src/controllers/privacidad.controller.ts` con zod/errores
      según contracts §1 y §3 (research R4)
- [x] T004 Crear `backend/src/routes/privacidad.routes.ts` (GET público
      `vigente` + GET admin `consentimientos` con `requireAuth +
      requireRole('administrador')`, research R5) y montar en
      `backend/src/app.ts`
- [x] T005 Ejecutar `cd backend && npx vitest run tests/integration/auth.test.ts`
      en verde antes de tocar el registro (rama base)

**Checkpoint**: esquema aplicado y endpoints montados — puede arrancar US1

---

## Phase 3: User Story 1 — El visitante lee el aviso y acepta al registrarse (P1) — MVP

**Goal**: página pública + casilla obligatoria + consentimiento atómico.

**Independent Test**: `cd backend && npx vitest run tests/integration/privacidad.test.ts`
y `cd frontend && npx vitest run src/pages/legales/PoliticaPrivacidadPage.test.tsx src/pages/registro/RegistroPage.test.tsx`
en verde.

### Backend

- [x] T006 [US1] Ampliar `esquemaRegistro` en
      `backend/src/controllers/auth.controller.ts` con `acepta_privacidad`
      y lanzar `ApiError(400, 'validacion', …)` cuando no sea `true`
      (research R3, contracts §2)
- [x] T007 [US1] Modificar `registrarCliente` en
      `backend/src/services/auth.service.ts` para transacción de cuenta +
      consentimiento con rollback (research R2, FR-003)
- [x] T008 [US1] Crear `backend/tests/integration/privacidad.test.ts`: GET
      vigente 200 público (título/versión/contenido), 404 sin política;
      register sin aceptación → 400 `validacion` y 0 filas; con aceptación →
      201 + fila con versión vigente y `origen = 'registro'` (contracts §1–§2)
- [x] T009 [US1] Actualizar `backend/tests/integration/auth.test.ts` y los
      registros de las demás pruebas de integración para enviar
      `acepta_privacidad: true` (research R6)
- [x] T010 [US1] Ejecutar `cd backend && npx vitest run tests/integration/privacidad.test.ts tests/integration/auth.test.ts`

### Frontend

- [x] T011 [P] [US1] Crear `frontend/src/pages/legales/PoliticaPrivacidadPage.tsx`
      (carga, error con reintento, contenido con saltos de línea, enlace de
      vuelta a login)
- [x] T012 [P] [US1] Ampliar `frontend/src/pages/registro/RegistroPage.tsx`
      con casilla obligatoria enlazada a `/privacidad` (no envía sin marcar;
      mensaje local) y `acepta_privacidad: true` en el body (FR-006)
- [x] T013 [US1] Registrar la ruta pública `/privacidad` en
      `frontend/src/App.tsx`
- [x] T014 [P] [US1] Crear `frontend/src/pages/legales/PoliticaPrivacidadPage.test.tsx`
      (muestra el aviso, estado de error con reintento) y ampliar
      `frontend/src/pages/registro/RegistroPage.test.tsx` (sin casilla no
      envía; con casilla envía `acepta_privacidad: true`)

**Checkpoint**: US1 completa — leer, aceptar y persistir verificado

---

## Phase 4: User Story 2 — El administrador consulta los consentimientos (P2)

**Goal**: listado admin con permisos verificados.

**Independent Test**: `cd frontend && npx vitest run src/pages/admin/ConsentimientosPage.test.tsx`
y `cd backend && npx vitest run tests/integration/privacidad.test.ts` en verde.

- [x] T015 [US2] Agregar a `backend/tests/integration/privacidad.test.ts`
      los permisos: 200 admin, 401 sin cookie, 403 cliente/cajero/cocinero,
      y que el listado refleja el consentimiento recién creado (FR-005)
- [x] T016 [P] [US2] Crear `frontend/src/pages/admin/ConsentimientosPage.tsx`
      (tabla nombre, correo, versión, fecha; estado vacío y de error)
- [x] T017 [P] [US2] Agregar el ítem `/admin/consentimientos` a
      `frontend/src/layouts/AdminLayout.tsx` y la ruta protegida en
      `frontend/src/App.tsx` (FR-008)
- [x] T018 [US2] Crear `frontend/src/pages/admin/ConsentimientosPage.test.tsx`
      (lista, vacío, error)

**Checkpoint**: US2 completa — consulta administrativa verificada

---

## Phase 5: User Story 3 — El aviso enlazado y documentado (P3)

**Goal**: hallazgo del aviso desde login/registro y estado del borrador
documentado.

- [x] T019 [P] [US3] Agregar el enlace al aviso en
      `frontend/src/pages/login/LoginPage.tsx` y verificarlo en
      `RegistroPage.test.tsx` / `LoginPage.test.tsx` (FR-007)
- [x] T020 [US3] Confirmar que el contenido sembrado en la migración está
      marcado como borrador pendiente de revisión legal (FR-009) y anotarlo
      en `docs/sprints.md` como pendiente de aprobación

**Checkpoint**: US3 completa — trazabilidad lista para la demo

---

## Phase 6: Polish & Cross-Cutting Concerns

- [x] T021 Actualizar `docs/sprints.md` con la entrada del módulo y
      `docs/Requerimientos_MVP.md` / `docs/Matriz_de_calidad.md` si aplican
- [x] T022 Actualizar `.specify/feature.json` y el conteo de pruebas en
      `AGENTS.md`
- [x] T023 Ejecutar `node scripts/verify.mjs` en verde (gate final)
- [x] T024 Redactar el texto completo del aviso y publicarlo como **versión 2**
      en `migrations/004_aviso_privacidad_v2.sql` (FR-009/FR-011: la versión 1
      no se edita), aplicarlo con `npm run migrate` y comprobar en
      `privacidad.test.ts` que la política devuelta es `MAX(version)`
      — HECHO 2026-11-30: migración aplicada, 7/7 casos en verde

---

## Dependencies & Execution Order

- **Phase 1 → Phase 2 → Phase 3/4/5**: US1 bloquea a US2 (sin registros no
  hay listado) y US2 depende de T002–T004; US3 es independiente tras Phase 3.
- **Paralelo**: T003/T004 con T006; T011/T012 entre sí; T016/T017; T019.

## Notes

- Pruebas de integración en serie, usuarios `test-*@example.com`, limpieza en
  `afterAll` (AGENTS.md).
- Commits pequeños con mensajes en español.
- Cambio de contrato del registro → revisar todas las pruebas que registran
  clientes (T009).
