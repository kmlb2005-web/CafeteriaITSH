# Actividad 2 — Responsabilidad y riesgo

**Proyecto**: Sistema de Pedidos Anticipados — Cafetería ITSH
**Fecha**: 2026-11-04

Trabajar con IA no elimina mi responsabilidad: la traslada. Si la IA comete un
error y yo lo integré sin revisar, el responsable soy yo. Por eso defino **tres
riesgos** de mi proyecto, **el control que hoy tengo** (algo real, verificable en
el repositorio) y **cómo respondo** si el riesgo se materializa.

## Riesgo 1 — Cobro duplicado

**Qué podría pasar**: un mismo pedido se cobra dos veces — ya sea por dos
solicitudes simultáneas del cajero, por un reintento de la pasarela, o porque la
IA “optimiza” el pago quitando la validación de estado y no me doy cuenta.

**Control que tengo hoy**:

- **Restricción en la base**: `UNIQUE KEY uq_pago_pedido (pedido_id)` en la tabla
  pago (`migrations/001_crear_esquema.sql`) — un pedido solo puede tener *una*
  fila de pago; un segundo `INSERT` colisiona en lugar de duplicar.
- **Transacción con bloqueo**: el cobro abre transacción y lee el pedido con
  `FOR UPDATE` antes de tocar nada (`pedidos.service.ts`, funciones
  `cobrarEnMostrador` y el pago en línea); si el estado ya es `Pagado`, responde
  `409 ya_pagado` y hace `rollback`.
- **Prueba automatizada**: `backend/tests/integration/pedidos.test.ts` incluye el
  caso de **5 cobros simultáneos** sobre el mismo pedido: 1 responde 200 y 4
  responden 409, con una sola fila en `pago` (defecto D-02, cerrado en
  `docs/Matriz_de_calidad.md`).

**Cómo respondo**: si algún día aparece un cobro duplicado en producción,
primero detengo el corte de caja afectado, concilio contra la tabla `pago`
(búsqueda por `pedido_id`), y **no** toco el código hasta revisar la
Espec 004 (`specs/004-advance-orders-payment/spec.md`) y reproducir el caso con
la prueba de concurrencia. Antes de aceptar cualquier cambio de la IA en el flujo
de pago, corro `npx vitest run tests/integration/pedidos.test.ts` y verifico que
el caso de cobros simultáneos siga en verde.

## Riesgo 2 — Datos personales expuestos

**Qué podría pasar**: filtrar nombres, correos o información de pedidos de
alumnos y docentes — por un mensaje de error con stack trace, por un endpoint sin
autorización, por guardar el JWT en `localStorage`, o por dejar un `.env` con
secretos dentro del repositorio.

**Control que tengo hoy**:

- **Errores sin fugas**: todas las respuestas de error usan el formato exacto
  `{ "error": { "code", "message" } }`; está prohibido mostrar stack traces al
  usuario (regla §15 de `docs/reglas.md`) y hay prueba para eso
  (`backend/tests/unit/error.test.ts`).
- **Sesión endurecida**: JWT en cookie `HttpOnly` (no accesible desde
  JavaScript), contraseñas solo con bcrypt, autorización por rol en la API con
  `requireAuth` / `requireRole` y en la UI con `ProtectedRoute`.
- **Secretos fuera del código**: variables nuevas se agregan a
  `src/config/env.ts` (validación con zod) y a `.env.example`; el `.env` real
  nunca se commitea y hay un job de CI que falla si `.env` queda versionado.
- **Registro sin fugas de información**: responder igual con contraseña errónea
  que con cuenta inexistente, y aceptar correo repetido sin revelar más de la
  cuenta (caso RF-01, `auth.test.ts`).

**Cómo respondo**: revisión **antes de publicar**, no después. Checklist
aplicado a cada cambio: (1) ningún endpoint nuevo sin `requireAuth`/`requireRole`
justificado, (2) ningún dato personal en logs o mensajes al usuario, (3)
`git status` limpio de archivos `.env`, (4) ejecutar el gate completo. Si algo
se filtra: rotar secretos (clave JWT, credenciales de BD), revisar el log de
accesos y corregir la causa raíz antes de volver a desplegar.

**Investigación: cómo reviso si mi sistema es seguro antes de publicar**

| Herramienta | Qué detecta | Costo | Para qué la usaría aquí |
|---|---|---|---|
| `npm audit` | Vulnerabilidades conocidas en dependencias de `backend/` y `frontend/` | Gratis | Primera barrida, en cada entrega; ya está disponible en el proyecto |
| **OWASP ZAP** (Quick Scan) | Exposición web: cabeceras de seguridad, cookies sin `SameSite`, endpoints sin protección, XSS | Gratis | Barrido dinámico contra la app corriendo en local (`localhost:5173`) |
| **Semgrep** | Patrones de código inseguro (SQL con concatenación, `eval`, secrets hardcodeados) | Gratis (comunidad) | Reglas propias para TypeScript/Express antes de integrar |
| **GitHub Dependabot** | Dependencias desactualizadas con CVEs + alertas en PRs | Gratis | Automático en el repositorio |
| **Snyk** | Deps + IaC + análisis más profundo | Freemium | Si quiero un informe formal para la entrega |
| **SonarQube / SonarCloud** | Código duplicado, bugs, *code smells*, cobertura | Gratis (comunidad) | Revisión de calidad del código junto con lint y typecheck |

**Decisión para este proyecto**: combinación gratuita — `npm audit` en cada
entrega, **OWASP ZAP** en el barrido de seguridad antes de publicar, Dependabot
activo en el repo y Semgrep si quiero reglas a medida. Snyk/Sonar quedan como
opción para un informe más formal.

## Riesgo 3 — Cambio de estado inválido en un pedido

**Qué podría pasar**: un pedido saltarse el flujo previsto (de `Pendiente` a
`Entregado` sin pasar por `Pagado` y `En preparación`), dejarlo en un estado
inconsistente, o que la IA “simplifique” el flujo quitando validaciones y la
cocina trabaje sobre pedidos sin pagar.

**Control que tengo hoy**:

- **Máquina de estados en la base**: la tabla `transicion_estado` define qué
  transiciones son legales (con `PK (desde_id, hacia_id)`); el código consulta
  `SELECT 1 FROM transicion_estado WHERE desde_id = ? AND hacia_id = ?` antes de
  cada cambio y responde `409 transicion_invalida` si la transición no existe.
- **Estados mínimos fijados por regla**: `Pendiente, Pagado, En preparación,
  Listo, Entregado, Cancelado` (reglas del proyecto), con historial por pedido en
  `pedido_historial`.
- **Transacciones**: cada cambio de estado se hace dentro de `beginTransaction`
  con `rollback` ante cualquier fallo; el aviso de “pedido listo” nunca bloquea
  ni revierte la transición (RF-04, probado en `mis-pedidos.test.ts`).

**Cómo respondo**: si veo un estado raro en producción, lo primero es revisar
`pedido_historial` del pedido afectado (ahí está la traza de quién cambió qué y
cuándo). Si el origen es un cambio de la IA, revierto el commit, y exijo que
cualquier modificación de flujo pase por el spec (`specs/006-order-tracking-notifications/spec.md`)
y por la prueba de transiciones antes de volver a integrarse.

---

> 📸 **Captura 1** — `docs/evidencias/actividades/02-cobros-simultaneos.png`
> Salida de `cd backend && npx vitest run tests/integration/pedidos.test.ts`
> mostrando en verde el caso de 5 cobros simultáneos (1×200, 4×409, una fila en
> `pago`).

> 📸 **Captura 2** — `docs/evidencias/actividades/02-error-generico.png`
> Respuesta `{"error":{"code":"...","message":"..."}}` de `POST /api/auth/login`
> con contraseña errónea, vista en la pestaña Network del DevTools, sin stack
> trace.

> 📸 **Captura 3** — `docs/evidencias/actividades/02-npm-audit.png`
> Salida de `npm audit` en `backend/` (y `frontend/`) con el resumen de
> vulnerabilidades.

> 📸 **Captura 4** — `docs/evidencias/actividades/02-zap-scan.png`
> OWASP ZAP — Quick Scan contra la app corriendo en local, con la tabla de
> alertas. *(Si no instalas ZAP, sustituir por la salida de
> `npm audit --audit-level=high` y dejar la tabla comparativa de la sección de
> investigación como respaldo.)*
