# Research: Aviso de Privacidad

**Fecha**: 2026-11-28

Decisiones técnicas resueltas antes de diseñar. Cada una responde a una duda
concreta de `spec.md` y se refleja en `data-model.md` y `contracts/`.

## R1 — ¿Dónde vive el texto del aviso: constante en el frontend o base de datos?

**Decisión**: tabla `politica_privacidad` en MySQL, sembrada por la migración
`003_politica_privacidad.sql`.

**Opciones evaluadas**:

| Opción | Pros | Contras |
|---|---|---|
| Constante/asset en el frontend | Cero consultas; sin migración | El backend no puede saber qué versión aceptó el usuario; el texto "oficial" quedaría fuera de la fuente de verdad y habría que duplicarlo para el registro |
| **Tabla con versiones (elegida)** | El consentimiento apunta a la versión exacta; el endpoint público y el registro leen la misma fila; agregar editor de admin en el futuro no requiere migración | 1 migración y 1 consulta más |

**Por qué importa**: si el texto viviera sólo en el frontend, la pregunta
"¿qué versión aceptó Juan?" no tendría respuesta verificable, que es justamente
el valor de US2. La opción de tabla además respeta "sin dependencias nuevas"
y el patrón sin ORM (`mysql2` query directa).

## R2 — ¿Cómo se garantiza que cuenta y consentimiento sean atómicos?

**Decisión**: transacción en `registrarCliente` (`auth.service.ts`): se
obtiene la conexión del pool con `pool.getConnection()`, se ejecuta el
`INSERT` de usuario, se extrae `insertId`, se ejecuta el `INSERT` del
consentimiento con esa misma conexión y se hace `commit`; ante cualquier error
`rollback` y se propaga el error (con el 409 de correo duplicado conservado).

**Por qué importa**: FR-003. Sin transacción, un fallo intermedio dejaría
cuentas sin consentimiento, que es exactamente lo que un revisor de
cumplimiento detectaría como incumplimiento.

## R3 — ¿Qué código y mensaje de error usa el rechazo por falta de aceptación?

**Decisión**: `ApiError(400, 'validacion', 'Debe aceptar el Aviso de
privacidad para crear la cuenta.')`, lanzado desde el controller cuando
`acepta_privacidad !== true`. Se prefiere un `ApiError` explícito a un
`z.literal(true)` para dar un mensaje humano y una prueba de código exacto
(`validacion`), consistente con el manejo actual de zod en
`middleware/error.ts`.

**Por qué importa**: §15 (formato exacto) y legibilidad en la UI del
registro.

## R4 — ¿Qué pasa si no hay política vigente (o la consulta falla)?

**Decisión**: `politicaVigente()` devuelve `null` si no hay filas → el
controller responde 404 `no_encontrado` con mensaje claro; el registro, al
depender de la política vigente para insertar el consentimiento, también
falla en lugar de crear una cuenta "a medias". La UI de `/privacidad` muestra
el mensaje de error con botón de reintento (patrón ya usado en `MenuPage`).

**Por qué importa**: edge case explícito de la spec; evita un estado silencioso
donde se acepta un texto inexistente.

## R5 — ¿Dónde se protege la consulta de consentimientos?

**Decisión**: `requireAuth + requireRole('administrador')` aplicados con
`router.use(...)` en el router nuevo, mismo patrón que
`usuarios.routes.ts`; se monta en `app.ts` bajo `/api/admin/consentimientos`.
Las pruebas cubren 401 sin cookie y 403 con JWT de cliente, cajero y cocinero.

**Por qué importa**: FR-005, §II. Es el mismo patrón ya probado en
`permisos-cliente.test.ts`, así que la verificación es mecánica.

## R6 — ¿Cómo se prueba el registro sin romper la suite existente?

**Decisión**: los registros de `auth.test.ts` y de otras pruebas de
integración que crean clientes deben enviar `acepta_privacidad: true`; el caso
nuevo de 400 se agrega en `privacidad.test.ts`. Usuarios con
`test-*@example.com` y limpieza en `afterAll` (el `DELETE FROM usuario` en
cascada borra sus consentimientos).

**Por qué importa**: FR-010 y la nota de AGENTS.md sobre pruebas en serie
compartiendo la BD: si se deja un registro existente sin el campo, la suite
entera se pone en rojo por un cambio de contrato esperado.

## R7 — Texto del borrador

**Decisión**: redactar el aviso en español cubriendo sólo los datos que la app
realmente persiste (nombre, correo, hash de contraseña, pedidos, estados,
notificaciones), con los apartados clásicos: responsable, datos recabados,
finalidades, base de consentimiento, destino/transferencias (ninguna fuera
del plantel), derechos ARCO y contacto, más la marca "borrador pendiente de
revisión legal".

**Por qué importa**: FR-009. Debe quedar evidente en la migración que el
texto no está aprobado legalmente todavía; la aprobación se registra como
nueva versión cuando llegue el texto final.
