# Implementation Plan: Aviso de Privacidad — Lectura, Consentimiento y Consulta

**Branch**: `014-aviso-privacidad` | **Date**: 2026-11-28 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/014-aviso-privacidad/spec.md`

## Summary

Agregar el módulo de aviso de privacidad en tres frentes: (1) una página
pública `/privacidad` que lee la política vigente desde
`GET /api/privacidad/vigente`; (2) el consentimiento obligatorio en el
registro — `acepta_privacidad: true` exigido por zod y grabado en la misma
transacción que la cuenta, en la tabla nueva `consentimiento_privacidad`; y
(3) la consulta administrativa en `/admin/consentimientos` que consume
`GET /api/admin/consentimientos`. La política se versiona en la tabla nueva
`politica_privacidad`, sembrada con el borrador del aviso por la migración
`003_politica_privacidad.sql` (sin editor de admin: el modelo queda preparado
para agregarlo después sin migración).

## Technical Context

**Language/Version**: TypeScript 6 (backend ESM `NodeNext`, frontend React 19 +
Vite 8)

**Primary Dependencies**: ya existentes — Express, zod, mysql2, Vitest 4,
supertest (backend), Testing Library (frontend). **Sin dependencias nuevas**
(§22).

**Storage**: MySQL 8 vivo local (pruebas de integración, patrón
`fileParallelism: false` con datos `test-*@example.com`); **migración nueva**
`migrations/003_politica_privacidad.sql` (2 tablas + siembra de la versión 1).

**Testing**: Vitest — `backend/tests/integration/privacidad.test.ts` y
`frontend/src/**/*.test.tsx`; gate `node scripts/verify.mjs` (lint + typecheck
+ pruebas de ambos paquetes).

**Target Platform**: Windows (desarrollo local y runner self-hosted
`cafeteria-itsh-win`); Node.js 20.

**Project Type**: Web application (paquetes `backend/` y `frontend/`, sin
workspaces).

**Performance Goals**: gate local en unos minutos; el endpoint público lee
una sola fila con índice único por versión.

**Constraints**: secretos sólo en `.env` (§21); respuestas de error
exactamente `{ error: { code, message } }` sin información interna (§15);
todo en español; transacción única en el registro; pruebas de integración en
serie con limpieza en `afterAll`.

**Scale/Scope**: 1 migración, 1 módulo backend nuevo (routes/controllers/
services) + `auth.controller`/`auth.service` ampliados, 3 rutas frontend (2
públicas nuevas/ampliadas, 1 admin nueva), ~5 archivos de prueba (2 backend, 3
frontend), docs de spec y de calidad. Conteo de referencia: 31 archivos /
191 pruebas.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Requisito (constitución / reglas) | Estado | Notas |
|---|---|---|
| §I Alcance MVP cerrado — nada fuera de alcance | ⚠️ | El módulo es nuevo: requiere aprobación de la patrocinadora en la demo (spec US3/Assumptions); el alcance pedido (leer, aceptar, consultar) no añade funcionalidad ajena al MVP |
| §II Seguridad — JWT + roles, sin datos de tarjetas | ✅ | Listado sólo `administrador` (401/403); el aviso cubre sólo datos que sí se persisten |
| §III Frontend única app + rutas protegidas por sesión y rol | ✅ | `/privacidad` pública por diseño; `/admin/consentimientos` tras `ProtectedRoute roles={['administrador']}` |
| §IV Calidad: Vitest, pruebas de lógica crítica | ✅ | Pruebas de integración (consentimiento, permisos) y de componente (página pública, casilla, vista admin) |
| §V Operación/UX: mensajes claros, táctil ≥44 px | ✅ | Estados de carga/error en la página pública; casilla con etiqueta enlazada y mensaje claro |
| §22 Dependencias — no agregar sin justificar | ✅ | FR-010: ninguna dependencia nueva |
| §15 Errores `{ error: { code, message } }` sin fugas | ✅ | 400/401/403/404 con formato exacto, cubierto por pruebas |

**Gate**: PASS con una salvedad consciente (§I): el módulo es una adición de
alcance aprobada explícitamente por el usuario y validable en la demo; no hay
violaciones técnicas. *Re-check post-diseño* (tras `research.md`,
`data-model.md` y `contracts/`): PASS — sin dependencias, sin secretos en el
repo, errores con formato exacto y transacción única en el registro.

## Project Structure

### Documentation (this feature)

```text
specs/014-aviso-privacidad/
├── plan.md              # Este archivo (/speckit.plan)
├── research.md          # Fase 0 (dónde vive el texto y cómo se versiona)
├── data-model.md        # Fase 1 (política + consentimiento)
├── contracts/
│   └── politicas-api.md # Fase 1 (los 3 endpoints y su formato exacto)
└── tasks.md             # /speckit.tasks
```

### Source Code (repository root)

```text
migrations/
└── 003_politica_privacidad.sql   # NUEVO: 2 tablas + siembra del borrador v1

backend/src/
├── routes/privacidad.routes.ts        # NUEVO: GET vigente (público)
├── controllers/privacidad.controller.ts  # NUEVO
├── services/privacidad.service.ts     # NUEVO: política vigente + consentimientos
├── controllers/auth.controller.ts      # AMPLIAR: acepta_privacidad en el esquema
├── services/auth.service.ts            # AMPLIAR: transacción cuenta + consentimiento
└── app.ts                              # AMPLIAR: montar /api/privacidad y /api/admin/consentimientos

backend/tests/integration/
├── privacidad.test.ts   # NUEVO: vigente, registro con/sin aceptación, permisos
└── auth.test.ts         # AMPLIAR: los registros existentes mandan aceptación

frontend/src/
├── pages/legales/PoliticaPrivacidadPage.tsx  # NUEVO: /privacidad
├── pages/legales/PoliticaPrivacidadPage.test.tsx  # NUEVO
├── pages/registro/RegistroPage.tsx           # AMPLIAR: casilla obligatoria
├── pages/registro/RegistroPage.test.tsx      # AMPLIAR: caso de la casilla
├── pages/admin/ConsentimientosPage.tsx       # NUEVO: /admin/consentimientos
├── pages/admin/ConsentimientosPage.test.tsx  # NUEVO
├── layouts/AdminLayout.tsx                   # AMPLIAR: ítem de navegación
└── App.tsx                                   # AMPLIAR: 2 rutas nuevas

docs/
├── sprints.md             # AMPLIAR: entrada del módulo de privacidad
└── Requerimientos_MVP.md  # AMPLIAR: fila del nuevo requisito (si aplica)
```

**Structure Decision**: se conserva la estructura de dos paquetes
independientes y el patrón `routes → controllers → services`; la política es
un módulo nuevo montado en `app.ts` y la consulta admin se agrega bajo el
mismo prefijo `/api/admin` ya protegido por rol en el propio router.

## Complexity Tracking

| Violación | Justificación | Aprobación |
|---|---|---|
| §I — módulo nuevo fuera del MVP cerrado | Pedido explícito del usuario; alcance acotado (leer/aceptar/consultar) y demo con la patrocinadora en el cierre del sprint | Pendiente de validar en la demo |

Ninguna otra violación justificada.
