# Contrato de API: Aviso de Privacidad

**Endpoints nuevos y cambio de contrato del registro.** Formato de error
común a todos (§15): `{ "error": { "code": "...", "message": "..." } }` —
nunca stack traces ni información interna.

---

## 1. `GET /api/privacidad/vigente` — política vigente (público)

Sin autenticación. Devuelve la versión más reciente.

**200**

```json
{
  "id": 1,
  "version": 1,
  "titulo": "Aviso de privacidad — Sistema de Pedidos Anticipados Cafetería ITSH",
  "contenido": "BORRADOR — PENDIENTE DE REVISIÓN LEGAL\n\n1. Responsable…",
  "vigente_desde": "2026-11-28T12:00:00.000Z"
}
```

| Caso | Código | `error.code` | `error.message` |
|---|---|---|---|
| No existe ninguna política | 404 | `no_encontrado` | `No hay un aviso de privacidad publicado. Intenta más tarde.` |

**Nota de contrato**: `contenido` conserva los saltos de línea del texto; la
UI los renderiza como párrafos (no como HTML — sin riesgo de inyección).

---

## 2. `POST /api/auth/register` — registro con consentimiento (público)

**Cambio de contrato**: se agrega un campo obligatorio.

```json
{
  "nombre": "Alumno de Prueba",
  "correo": "alumno@itsh.mx",
  "password": "Secreta123",
  "acepta_privacidad": true
}
```

**201** — igual que hoy (`id`, `nombre`, `correo`, `rol`, `activo`) y además:

- en la misma operación se inserta una fila en `consentimiento_privacidad`
  con `politica_id` de la versión vigente y `origen = 'registro'`.

| Caso | Código | `error.code` | `error.message` |
|---|---|---|---|
| `acepta_privacidad` ausente o distinto de `true` | 400 | `validacion` | `Debe aceptar el Aviso de privacidad para crear la cuenta.` |
| Datos inválidos (como hoy) | 400 | `validacion` | `Datos inválidos: …` |
| Correo duplicado (como hoy) | 409 | `duplicado` | `Ya existe una cuenta con ese correo.` |
| Sin política vigente | 400 | `validacion` | `Debe aceptar el Aviso de privacidad para crear la cuenta.` |

**Garantía atómica**: si el `INSERT` de consentimiento falla, no persiste la
cuenta (rollback); si el de la cuenta falla, no persiste el consentimiento.

---

## 3. `GET /api/admin/consentimientos` — listado (administrador)

`requireAuth + requireRole('administrador')` sobre todo el router.

**200** — arreglo, más reciente primero:

```json
[
  {
    "usuario_id": 12,
    "nombre": "Alumno de Prueba",
    "correo": "alumno@itsh.mx",
    "version": 1,
    "origen": "registro",
    "aceptado_en": "2026-11-28T12:34:56.000Z"
  }
]
```

| Caso | Código | `error.code` |
|---|---|---|
| Sin cookie de sesión | 401 | `no_autorizado` |
| Sesión de `usuario`, `cajero` o `cocinero` | 403 | `prohibido` |

**No existe** endpoint de edición/creación de políticas en esta feature
(FR-011 / fuera de alcance); el modelo de versiones lo permite en el futuro
sin migración.

---

## Rutas de frontend asociadas

| Ruta | Sesión requerida | Pantalla |
|---|---|---|
| `/privacidad` | ninguna (pública) | `pages/legales/PoliticaPrivacidadPage.tsx` — carga, error con reintento, contenido con saltos de línea |
| `/admin/consentimientos` | `administrador` | `pages/admin/ConsentimientosPage.tsx` — tabla usuario/correo/versión/fecha |

La casilla del registro (`RegistroPage`) sólo envía el formulario cuando
`acepta_privacidad` es `true` y ofrece el enlace al aviso; `LoginPage`
incluye el mismo enlace en su pie.
