# Data Model: Aviso de Privacidad

**Migraciones**: `migrations/003_politica_privacidad.sql` (esquema) y
`migrations/004_aviso_privacidad_v2.sql` (texto completo del aviso), aplicadas
con `cd backend && npm run migrate` (ver `migrations/README.md`).

## Entidades nuevas

### `politica_privacidad` — documento del aviso, versionado

| Columna | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | INT | PK AUTO_INCREMENT | |
| `version` | INT | NOT NULL, `UNIQUE KEY uq_politica_version` | Número creciente; sólo se añaden versiones (FR-011) |
| `titulo` | VARCHAR(150) | NOT NULL | Encabezado mostrado en `/privacidad` |
| `contenido` | MEDIUMTEXT | NOT NULL | Texto completo del aviso (con saltos de línea) |
| `vigente_desde` | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP | Fecha de publicación de la versión |
| `creado_en` | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP | |

Relación: ninguna hacia otras tablas (catálogo independiente).

**Siembra**: versión 1 con el borrador pendiente de revisión legal (FR-009),
insertada con guarda `WHERE NOT EXISTS` para que sea idempotente. El texto
completo del aviso se publica como **versión 2** en
`004_aviso_privacidad_v2.sql` (FR-011: la versión 1 no se edita); la consulta
pública siempre devuelve `MAX(version)`.

### `consentimiento_privacidad` — bitácora inmutable de aceptación

| Columna | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | INT | PK AUTO_INCREMENT | |
| `usuario_id` | INT | NOT NULL, FK → `usuario(id)` ON DELETE CASCADE | Índice `idx_consentimiento_usuario` |
| `politica_id` | INT | NOT NULL, FK → `politica_privacidad(id)` | Versión exacta aceptada |
| `origen` | VARCHAR(20) | NOT NULL DEFAULT `'registro'` | Extensible (`formulario`, `renovacion`) sin migración |
| `aceptado_en` | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP | Momento de la aceptación |

Relación: N consentimientos → 1 usuario; N consentimientos → 1 política.
Modelo **append-only**: no se actualiza ni se borra un consentimiento ya
registrado (un usuario podría aceptar versiones distintas en el tiempo).

Índice compuesto `idx_consentimiento_usuario_politica (usuario_id, politica_id)`
para la consulta futura de "¿aceptó la versión vigente?".

## Estados y reglas

- **Política vigente**: la fila de `version` más alto (query `ORDER BY
  version DESC LIMIT 1`). No hay columna de estado "activa" porque sólo se
  publican versiones nuevas; se evita un estado mutable que podría dejar dos
  "vigentes" por error.
- **Registro de cuenta**: transacción `INSERT usuario` → `INSERT
  consentimiento_privacidad` → `commit`; cualquier error hace `rollback`
  (FR-003, research R2). El consentimiento usa la política vigente obtenida
  dentro de la misma transacción.
- **Usuarios previos al módulo**: sin fila de consentimiento; la vista admin
  lista sólo los existentes (sin retro-relleno).
- **Borrado de usuario**: `ON DELETE CASCADE` limpia sus consentimientos
  (coherente con la limpieza de pruebas `DELETE FROM usuario ...`).

## Cambios en entidades existentes

Ninguno. `usuario` y el resto del esquema baseline no cambian; no se añaden
columnas ni se tocan tablas de pedidos.

## Consultas principales

```sql
-- Política vigente (público y registro)
SELECT id, version, titulo, contenido, vigente_desde
FROM politica_privacidad ORDER BY version DESC LIMIT 1;

-- Consentimiento nuevo (dentro de la transacción del registro)
INSERT INTO consentimiento_privacidad (usuario_id, politica_id, origen)
VALUES (?, ?, 'registro');

-- Listado para administrador
SELECT c.aceptado_en, c.origen, p.version, u.nombre, u.correo
FROM consentimiento_privacidad c
JOIN politica_privacidad p ON p.id = c.politica_id
JOIN usuario u ON u.id = c.usuario_id
ORDER BY c.aceptado_en DESC, c.id DESC;
```
