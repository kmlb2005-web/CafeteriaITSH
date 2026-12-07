# Data Model: PWA + Imágenes por Platillo

**Migración**: `migrations/005_imagen_platillo.sql`, aplicada con
`cd backend && npm run migrate` (ver `migrations/README.md`).

## Entidades nuevas

Ninguna. Sólo se amplía una entidad existente.

## Cambios en entidades existentes

### `platillo` — nueva columna `imagen`

| Columna | Tipo | Restricciones | Notas |
|---|---|---|---|
| `imagen` | VARCHAR(255) | NULL | Ruta pública del archivo, p. ej. `/uploads/platillos/9f3c….png`. `NULL` = sin imagen (comportamiento actual) |

```sql
ALTER TABLE platillo
  ADD COLUMN imagen VARCHAR(255) NULL AFTER descripcion;
```

- **Sin FK ni índice**: es una ruta, no una entidad; se lee en los mismos
  `SELECT` que ya traen `nombre/categoria/descripcion`.
- **Sin `ON UPDATE`**: la ruta cambia sólo cuando el admin sube o quita
  imagen (UPDATE explícito del servicio).
- Los platillos sembrados en `002_seed_inicial.sql` quedan con `NULL` (fuera
  de alcance: no se agregan imágenes al seed).

### `menu_dia` — sin cambios

La imagen no vive en el renglón del día: se resuelve con un `JOIN` a
`platillo` (ya existente en `menu.service.ts`), de modo que una imagen nueva
aparece en el menú de cualquier fecha sin tocar `menu_dia`.

## Almacenamiento de archivos (fuera de BD)

```
backend/uploads/platillos/<uuid>.<ext>     ← .gitignore
```

- **Nombre**: `crypto.randomUUID()` + extensión derivada de la firma mágica
  (`.jpg` / `.png` / `.webp`). Nunca el nombre del cliente (research R4).
- **Ruta en BD**: `/uploads/platillos/<uuid>.<ext>` (mismo origen que la API;
  funciona con el proxy de Vite en dev y con `express.static` en prod).
- **Consistencia columna↔disco** (FR-002):
  - *Reemplazar*: escribir archivo nuevo → UPDATE con la ruta nueva → borrar
    el archivo anterior (best effort, `ENOENT` ignorado).
  - *Quitar*: UPDATE `imagen = NULL` → borrar el archivo (best effort).
  - Si el UPDATE falla (404 platillo), se borra el recién escrito para no
    dejar huérfanos.
- **Límites**: ≤ 700 KB decodificado (validación del servicio), body JSON
  ≤ 1 MB en esa ruta (research R3).

## Estados y reglas

- `imagen IS NULL` → la UI muestra el ícono de categoría (regresión cero:
  es exactamente el comportamiento actual).
- Los archivos no se comparten entre platillos: cada subida es un archivo
  propio, por lo que reemplazar uno nunca afecta a otro.
- El seed y las pruebas existentes no envían `imagen`: el campo es opcional
  en todos los esquemas zod, así que **ningún contrato previo se rompe**.

## Consultas principales

```sql
-- Catálogo del admin (SELECT existente + imagen)
SELECT id, nombre, categoria, descripcion, imagen, activo
FROM platillo ORDER BY activo DESC, nombre;

-- Menú (JOIN existente + p.imagen)
SELECT m.id, m.platillo_id, p.nombre, p.categoria, p.descripcion,
       p.imagen, m.precio, m.disponible, m.especial, p.activo
FROM menu_dia m JOIN platillo p ON p.id = m.platillo_id
WHERE m.fecha = ? AND p.activo = TRUE ORDER BY p.nombre;

-- Alta con imagen
INSERT INTO platillo (nombre, categoria, descripcion, imagen)
VALUES (?, ?, ?, ?);

-- Quitar imagen
UPDATE platillo SET imagen = NULL WHERE id = ?;
```
