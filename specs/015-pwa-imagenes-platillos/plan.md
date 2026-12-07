# Implementation Plan: PWA Instalable + Imágenes por Platillo

**Branch**: `015-pwa-imagenes-platillos` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/015-pwa-imagenes-platillos/spec.md`

## Summary

Dos entregas en una feature: (1) **imágenes por platillo** — el admin sube una
foto desde `/admin/platillos` en el mismo JSON que ya usa (data URL base64, sin
multer), el backend valida firma mágica, escribe en `uploads/platillos/` y
guarda la ruta en la columna nueva `platillo.imagen`, que a su vez fluye a
`GET /api/menu` para que el alumno la vea en su tarjeta; y (2) **PWA** —
manifest con identidad verde, cuatro iconos PNG generados por un script propio
sin dependencias, y un service worker escrito a mano que deja el shell y el
último menú (con sus imágenes) disponibles sin conexión, sin cachear nunca
pedidos ni pagos.

## Technical Context

**Language/Version**: TypeScript 6 (backend ESM `NodeNext`, frontend React 19 +
Vite 8)

**Primary Dependencies**: ya existentes — Express, zod, mysql2, Vitest 4,
supertest (backend), Testing Library (frontend). **Sin dependencias nuevas**
(§22): sin multer, sin vite-plugin-pwa, sin Workbox, sin sharp.

**Storage**: MySQL 8 vivo local (pruebas de integración, patrón
`fileParallelism: false` con datos `test-*`); **migración nueva**
`migrations/005_imagen_platillo.sql` (1 columna); archivos en
`backend/uploads/platillos/` (fuera de git).

**Testing**: Vitest — `backend/tests/integration/platillos-imagen.test.ts`,
`spa.test.ts` ampliado; `frontend/src/pwa/pwa.test.ts` y tests de páginas
ampliados; gate `node scripts/verify.mjs` (lint + typecheck + pruebas de ambos
paquetes).

**Target Platform**: Windows (desarrollo local y runner self-hosted
`cafeteria-itsh-win`); Node.js 20.

**Project Type**: Web application (paquetes `backend/` y `frontend/`, sin
workspaces).

**Performance Goals**: gate local en ~3 min (línea base medida: backend 134 s +
frontend 37 s); la subida viaja una sola vez comprimida en el navegador
(≤ 1024 px, ~50–150 KB) y el menú offline se resuelve desde caché sin red.

**Constraints**: secretos sólo en `.env` (§21); respuestas de error exactamente
`{ error: { code, message } }` sin información interna (§15); todo en español;
pruebas de integración en serie con limpieza en `afterAll` (incluye borrar los
archivos subidos); HTTPS requerido para el SW en producción (§13).

**Scale/Scope**: 1 migración, 3 archivos backend nuevos
(`config/uploads.ts`, `services/imagenes.service.ts`, `lib/pwa.ts` +
`scripts/generar-iconos-pwa.mjs` en frontend), ~10 archivos backend modificados,
~8 frontend, 4 assets PNG + manifest + sw.js, ~6 archivos de prueba nuevos/ampliados. Conteo de referencia: 35 archivos / 213 pruebas.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Requisito (constitución / reglas) | Estado | Notas |
|---|---|---|
| §I Alcance MVP cerrado — nada fuera de alcance | ⚠️ | Feature pedida expresamente por la patrocinadora (PWA + imágenes); lo demás del MVP no se toca. Fuera de alcance listado en spec.md |
| §II Seguridad — JWT + roles, sin datos de tarjetas | ✅ | Subida sólo `administrador` (401/403); validación de firma mágica evita servir HTML/SVG desde el mismo origen; sin datos de tarjeta |
| §III Frontend única app + rutas protegidas por sesión y rol | ✅ | Sin rutas nuevas: se amplían `/admin/platillos` y `/menu`; el SW sólo intercepta GET del mismo origen |
| §IV Calidad: TypeScript estricto, arquitectura sencilla | ✅ | `imagenes.service.ts` con una responsabilidad; sin capas nuevas |
| §V Operación/UX: mensajes claros, táctil ≥44 px | ✅ | Errores de subida en español; botones existentes `size="touch"` conservados |
| §22 Dependencias — no agregar sin justificar | ✅ | **Cero dependencias nuevas**: base64 por JSON, SW a mano, iconos con `node:zlib` |
| §15 Errores `{ error: { code, message } }` sin fugas | ✅ | Nuevos códigos `imagen_invalida`, `payload_grande` con formato exacto; rama para errores de body-parser |
| §13 HTTPS en producción | ✅ | Requisito previo del proyecto; el SW lo exige y ya está contemplado |

## Technical Decisions

Ver `research.md` (R1–R10). Resumen: JSON+base64 en vez de multipart (R1);
archivos en disco servidos por `express.static` (R2); límite 1 MB sólo en la
ruta de platillos + rama 413 en `errorHandler` (R3); validación por firma
mágica (R4); SW network-first para `/api/menu` y `/api/auth/me`, sin caché para
el resto de la API (R5); iconos con rasterizador SDF propio y `node:zlib` (R6);
registro del SW sólo en PROD (R7); compresión en `<canvas>` con respaldo JPEG
(R8); pruebas con limpieza de archivos (R9); disco efímero aceptado y
documentado (R10).

## Documentation Impact

- Nueva spec completa en `specs/015-pwa-imagenes-platillos/`.
- `migrations/README.md`: nota de la migración 005.
- `.specify/feature.json`: apuntar a la feature nueva.
- `AGENTS.md`: actualizar conteo de archivos/pruebas.
- `docs/sprints.md` / `docs/Matriz_de_calidad.md`: entrada de la feature si
  aplica al cierre.
