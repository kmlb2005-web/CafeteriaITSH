# Contrato de API: Imágenes por Platillo + PWA

**Cambios a endpoints existentes.** Formato de error común a todos (§15):
`{ "error": { "code", "message" } }` — nunca stack traces ni información
interna. Todos los endpoints de platillos siguen con
`requireAuth + requireRole('administrador')`.

---

## 1. `POST /api/admin/platillos` — alta con imagen opcional (administrador)

**Cambio de contrato**: se agrega un campo opcional.

```json
{
  "nombre": "Gordita de chicharrón",
  "categoria": "Comida",
  "descripcion": "Con chicharrón",
  "imagen": "data:image/png;base64,iVBORw0KGgo..."
}
```

**201** — como hoy, más `imagen`:

```json
{
  "id": 12,
  "nombre": "Gordita de chicharrón",
  "categoria": "Comida",
  "descripcion": "Con chicharrón",
  "imagen": "/uploads/platillos/8f14e45f-....png",
  "activo": true
}
```

| Caso | Código | `error.code` | `error.message` |
|---|---|---|---|
| Sin `imagen` (como hoy) | 201 | — | `imagen: null` |
| Firma mágica no soportada (no JPEG/PNG/WebP) | 400 | `imagen_invalida` | `La imagen debe ser JPG, PNG o WebP.` |
| Base64 inválido o vacío | 400 | `imagen_invalida` | `La imagen debe ser JPG, PNG o WebP.` |
| Imagen decodificada > 700 KB | 413 | `payload_grande` | `La imagen es demasiado grande; usa una de menos de 700 KB.` |
| Body JSON > 1 MB | 413 | `payload_grande` | `La imagen es demasiado grande; usa una de menos de 700 KB.` |
| Nombre duplicado (como hoy) | 409 | `duplicado` | `Ya existe un platillo con ese nombre.` |

---

## 2. `PATCH /api/admin/platillos/:id` — editar con reemplazo o baja (administrador)

**Cambio de contrato**: `imagen` acepta data URL o `null`.

```json
{ "descripcion": "Editado", "imagen": "data:image/webp;base64,UklGRg..." }
```

```json
{ "imagen": null }
```

**200** — como hoy, más `imagen` (ruta nueva, o `null` si se quitó).

| Caso | Código | `error.code` | Notas |
|---|---|---|---|
| `imagen` ausente | 200 | — | No toca imagen ni archivo |
| `imagen` data URL | 200 | — | Escribe archivo nuevo, UPDATE, borra el anterior |
| `imagen: null` | 200 | — | UPDATE `NULL`, borra el archivo |
| Firma inválida / > 700 KB | 400 / 413 | `imagen_invalida` / `payload_grande` | No se escribe ni se actualiza nada |
| Id inexistente | 404 | `no_encontrado` | Como hoy; si hubo archivo escrito previo, se borra |

**Nota**: los demás campos (`nombre`, `categoria`, `descripcion`, `activo`)
se comportan exactamente igual que hoy.

---

## 3. `GET /api/admin/platillos` — listado (administrador)

**Cambio de contrato**: cada elemento incluye `imagen`.

```json
[
  {
    "id": 12,
    "nombre": "Gordita de chicharrón",
    "categoria": "Comida",
    "descripcion": "Con chicharrón",
    "imagen": "/uploads/platillos/8f14e45f-....png",
    "activo": true
  }
]
```

---

## 4. `GET /api/menu` y `GET /api/admin/menu` — renglones con imagen

**Cambio de contrato**: cada item agrega `imagen` (resuelta desde
`platillo`).

```json
{
  "fecha": "2026-12-03",
  "items": [
    {
      "id": 3,
      "platillo_id": 12,
      "nombre": "Gordita de chicharrón",
      "categoria": "Comida",
      "descripcion": "Con chicharrón",
      "imagen": "/uploads/platillos/8f14e45f-....png",
      "precio": 35,
      "disponible": true,
      "especial": false
    }
  ]
}
```

`imagen` es `null` cuando el platillo no tiene foto (los platillos del seed).

---

## 5. `GET /uploads/platillos/<uuid>.<ext>` — archivo (público, mismo origen)

- Servido por `express.static` en `/uploads`, **antes** del bloque SPA de
  `app.ts`, para que exista también sin build del frontend.
- Content-Type derivado de la extensión; `Cache-Control: public, max-age=86400`
  (el nombre es UUID: inmutable).
- Archivo inexistente → 404 JSON (el fallback SPA no entra porque la ruta
  tiene punto; se cubre en `spa.test.ts`).

---

## Rutas de frontend asociadas

| Ruta | Sesión requerida | Cambio |
|---|---|---|
| `/admin/platillos` | `administrador` | Campo «Imagen» (`input type=file accept="image/*"`), vista previa, botón «Quitar imagen», miniatura en la lista |
| `/admin/menu` | `administrador` | Miniatura `h-11 w-11` en cada renglón del menú y vista previa del platillo elegido en «Agregar al menú»; fallback a `IconoChip` |
| `/menu` | `usuario` | Banner `h-32 object-cover` con `loading="lazy"` y `alt`; fallback a `IconoChip` sin imagen o con `onError` |

## PWA (sin endpoints nuevos)

| Archivo | Contenido |
|---|---|
| `frontend/public/manifest.webmanifest` | `name`, `short_name`, `lang: es-MX`, `start_url: /`, `scope: /`, `display: standalone`, `theme_color: #1E7A46`, `background_color: #F6F1E9`, 4 iconos |
| `frontend/public/sw.js` | Estrategias de `research.md` R5; caché `cafeteria-v1` |
| `frontend/public/icono-192.png` etc. | Generados por `frontend/scripts/generar-iconos-pwa.mjs` |
| `frontend/index.html` | `lang="es"`, manifest, `theme-color`, `apple-touch-icon`, `meta description` |
