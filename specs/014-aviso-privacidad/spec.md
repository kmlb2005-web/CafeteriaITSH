# Feature Specification: Aviso de Privacidad — Lectura, Consentimiento y Consulta

**Feature Branch**: `014-aviso-privacidad`

**Created**: 2026-11-28

**Status**: Draft

**Input**: User description: "Implementar el módulo de políticas de privacidad:
una página pública con el aviso de privacidad enlazada desde login y registro,
consentimiento explícito y obligatorio al crear la cuenta (checkbox que acepta
la versión vigente, con registro de fecha y versión en base de datos) y una
vista de administración para consultar qué usuarios aceptaron qué versión y
cuándo. El texto lo redacta el equipo como borrador pendiente de revisión
legal. Sin editor de políticas para el admin (queda preparado el modelo para
agregarlo después) y sin dependencias nuevas."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - El visitante lee el aviso y acepta al registrarse (Priority: P1)

Como visitante que va a crear una cuenta, quiero leer el aviso de privacidad
en una página pública y, si estoy de acuerdo, marcar la casilla de aceptación
durante el registro, para que mi cuenta sólo se cree si acepté la política
vigente y quede constancia de esa aceptación.

**Why this priority**: es el núcleo del módulo: sin la página pública no hay
qué aceptar, y sin el consentimiento registrado el sistema no puede demostrar
que el alumno conoció el aviso. Entrega valor por sí sola (registro con
constancia).

**Independent Test**: puede probarse sin interfaz: `GET /api/privacidad/vigente`
sin sesión devuelve la versión vigente (la más reciente publicada) con su
contenido; `POST /api/auth/register`
sin `acepta_privacidad` responde 400 y **no** crea la cuenta; con
`acepta_privacidad: true` responde 201, crea la cuenta y deja una fila en
`consentimiento_privacidad` con la versión vigente y la fecha.

**Acceptance Scenarios**:

1. **Given** un visitante sin sesión, **When** abre `/privacidad`, **Then**
   ve el aviso de privacidad completo (título, versión y contenido) con
   estados de carga y de error claros.
2. **Given** el formulario de registro sin la casilla marcada, **When** se
   envía, **Then** no se hace la petición y aparece un mensaje local que pide
   aceptar el aviso.
3. **Given** un registro con `acepta_privacidad: true`, **When** el servidor
   lo procesa, **Then** responde 201 y crea el consentimiento con la versión
   vigente en la misma operación que la cuenta (si algo falla, no queda ni
   cuenta ni consentimiento a medias).
4. **Given** un registro sin `acepta_privacidad` (o en `false`), **When**
   llega al servidor, **Then** responde 400 con
   `{ error: { code, message } }` y no crea la cuenta.

---

### User Story 2 - El administrador consulta los consentimientos (Priority: P2)

Como administradora, quiero una pantalla en `/admin` que liste qué usuarios
aceptaron el aviso, con la versión aceptada y la fecha, para poder responder
ante una revisión de cumplimiento.

**Why this priority**: sin la consulta, el consentimiento queda guardado pero
no es utilizable; aun así es secundaria porque depende de que existan los
registros (US1).

**Independent Test**: puede probarse con pruebas de integración: con JWT de
`administrador`, `GET /api/admin/consentimientos` devuelve 200 con la lista
(actualizada con el registro recién creado); con JWT de cliente, cajero o
cocinero devuelve 403; sin sesión devuelve 401.

**Acceptance Scenarios**:

1. **Given** una sesión de administrador, **When** abre
   `/admin/consentimientos`, **Then** ve la tabla con nombre, correo, versión
   y fecha de aceptación.
2. **Given** una sesión de cajero, cocinero o cliente, **When** llama a
   `GET /api/admin/consentimientos`, **Then** recibe 403 con el formato de
   error estándar.
3. **Given** un consentimiento nuevo registrado, **When** el administrador
   recarga la lista, **Then** aparece el registro más reciente.

---

### User Story 3 - El aviso queda enlazado y documentado (Priority: P3)

Como patrocinadora, quiero que el aviso sea fácil de encontrar desde el login
y el registro, y que el texto borrador y su estado de revisión queden
documentados en el repositorio, para poder aprobarlo o pedir cambios antes de
la demo.

**Why this priority**: la trazabilidad documental (¿quién aprobó qué texto?)
es requisito de cierre, pero se apoya en US1 y US2.

**Independent Test**: revisando el repositorio: el enlace al aviso existe en
`LoginPage` y `RegistroPage`, y el texto fuente del borrador vive en la
migración con una nota de "pendiente de revisión legal".

**Acceptance Scenarios**:

1. **Given** el login o el registro, **When** se lee la pantalla, **Then**
   hay un enlace visible al aviso de privacidad que abre `/privacidad`.
2. **Given** la migración del módulo, **When** se revisa, **Then** el
   contenido sembrado está marcado como borrador pendiente de revisión legal.

---

### Edge Cases

- ¿Qué pasa si el servicio de la política está caído durante el registro? El
  registro se rechaza (no se promete aceptación de algo que no se pudo leer);
  la UI muestra el error sin pantalla rota.
- ¿Qué pasa si no existe ninguna política vigente en la base de datos? El
  endpoint público responde 404 `no_encontrado` y la UI ofrece reintentar; el
  registro queda rechazado mientras no haya política que aceptar.
- ¿Qué pasa si un usuario existente se registra de nuevo (correo
  duplicado)? Se conserva el 409 actual: el consentimiento se registra sólo
  para cuentas nuevas.
- ¿Qué pasa si la casilla viene `acepta_privacidad: false` explícitamente?
  Se trata igual que ausente: 400, sin cuenta.
- ¿Qué pasa con los usuarios creados antes de este módulo? No tienen fila de
  consentimiento; la vista admin sólo lista los existentes (no se
  retro-rellena).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: MUST existir una ruta pública `/privacidad` que muestre la
  política vigente (`GET /api/privacidad/vigente`) con estados de carga y de
  error; MUST NO requerir sesión.
- **FR-002**: `POST /api/auth/register` MUST exigir `acepta_privacidad: true`
  y rechazar con 400 cuando falte o sea `false`, sin crear la cuenta.
- **FR-003**: El registro de una cuenta y su consentimiento MUST ocurrir en
  una sola transacción: o ambas persisten o ninguna.
- **FR-004**: Cada consentimiento MUST registrar usuario, versión de la
  política aceptada, origen (`registro`) y fecha/hora.
- **FR-005**: `GET /api/admin/consentimientos` MUST devolver el listado sólo
  al rol `administrador` (401 sin sesión, 403 a otros roles).
- **FR-006**: `RegistroPage` MUST incluir una casilla obligatoria con enlace
  al aviso; sin marcar, MUST impedir el envío y mostrar un mensaje claro.
- **FR-007**: `LoginPage` y `RegistroPage` MUST enlazar a `/privacidad`.
- **FR-008**: MUST existir `/admin/consentimientos` (rol administrador) con
  tabla de usuario, correo, versión y fecha, agregada a la navegación del
  `AdminLayout`.
- **FR-009**: La política vigente MUST vivir en base de datos con versión
  numérica; el contenido sembrado MUST quedar marcado como **borrador pendiente
  de revisión legal** hasta su aprobación.
- **FR-010**: La feature MUST NO agregar dependencias nuevas (§22), MUST
  respetar el formato de error `{ error: { code, message } }` sin información
  interna (§15) y MUST mantener todo el código, mensajes y docs en español.
- **FR-011**: Al cambiar el texto del aviso en el futuro MUST publicarse como
  **versión nueva** (nunca editar la versión ya aceptada); los consentimientos
  conservan la versión que se aceptó.

### Key Entities

- **Política de privacidad**: documento de aviso con versión numérica única,
  título, contenido y fecha de vigencia; sólo se añaden versiones nuevas.
- **Consentimiento de privacidad**: registro inmutable de que un usuario
  aceptó una política concreta desde el origen `registro`, con fecha y hora.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `node scripts/verify.mjs` termina en verde con las pruebas
  nuevas incluidas (0 fallos).
- **SC-002**: Un registro sin aceptación produce 400 y 0 filas nuevas en
  `usuario` y `consentimiento_privacidad` (verificado por prueba).
- **SC-003**: Un registro con aceptación produce exactamente 1 fila de cuenta
  y 1 fila de consentimiento con la versión vigente (verificado por prueba).
- **SC-004**: Las 3 historias tienen al menos una prueba automatizada que las
  respalde (página pública, consentimiento, consulta admin con 401/403).
- **SC-005**: Ningún rol distinto de `administrador` puede leer el listado de
  consentimientos (403 comprobado para cliente, cajero y cocinero).
- **SC-006**: 0 dependencias nuevas en ambos `package.json`.

## Assumptions

- El texto del aviso lo redacta el equipo como **borrador**; su aprobación
  legal corresponde a la patrocinadora y queda como pendiente documentado
  (US3), no como bloqueo técnico.
- No hay editor de políticas para el admin en esta feature: el versionado en
  base de datos existe para que agregarlo después no requiera migración.
- Los usuarios creados antes del módulo no se retroalimentan con un
  consentimiento ficticio.
- La app no maneja datos de tarjetas (pago en efectivo/posada), por lo que el
  aviso cubre únicamente los datos que sí se persisten: nombre, correo, hash de
  contraseña, pedidos y estados.
- El registro de clientes (FR-005 del producto) sigue siendo público; sólo
  se le añade la condición del consentimiento, por lo que el cambio de
  alcance se valida con la patrocinadora en la demo del sprint.
