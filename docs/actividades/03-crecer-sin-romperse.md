# Actividad 3 — Crecer sin romperse

**Proyecto**: Sistema de Pedidos Anticipados — Cafetería ITSH
**Fecha**: 2026-11-04

Hoy el sistema atiende a decenas de usuarios. La pregunta es: **¿qué se rompe
primero si pasamos de 50 a 5,000 usuarios?** Responder con lo que sé de índices
y estructuras de datos me permite anticiparme en lugar de apagar incendios.

## Qué se rompería primero (en orden)

### 1. La consulta de pedidos / cola de cocina — la primera en caer

La lista de pedidos es la consulta más llamada del sistema (caja, cocina y
cliente la usan). Es una consulta con `JOIN` a `estado_pedido` filtrada por
nombre de estado y ordenada por fecha de creación:

```sql
SELECT p.id, p.numero, p.tipo, e.nombre AS estado, p.total, ...
FROM pedido p
JOIN estado_pedido e ON e.id = p.estado_id
WHERE e.nombre IN (?, ?, ...)
ORDER BY p.creado_en ASC, p.id ASC;
```

**Por qué se rompe**: el filtro es sobre `e.nombre` (de la tabla de estados,
pequeña) y el orden por `p.creado_en`. El `JOIN` obliga a recorrer los pedidos;
si el volumen crece y el plan del optimizador elige un recorrido completo de la
tabla (`type: ALL`), el tiempo sube linealmente con el número de pedidos. A
5,000 usuarios con cientos de pedidos diarios, cada “refrescar la pantalla de
cocina” se vuelve lenta — y como cocina la consulta cada pocos segundos, el
efecto se multiplica.

**Con qué de mi inventario lo anticipo**: sé que **un `ORDER BY` sobre una
columna sin índice obliga a ordenar en memoria todo el conjunto**, y que un
`JOIN` mal planificado escanea tablas enteras. Por eso:

- Corro `EXPLAIN` sobre esa consulta **antes** de que haya un problema de
  rendimiento, no después.
- Verifico que exista un índice que cubra el filtro/orden (hoy están
  `idx_pedido_estado` y `idx_pedido_fecha_recoleccion`; si el orden por
  `creado_en` se vuelve cuello de botella, el candidato es un índice compuesto
  tipo `idx_pedido_estado_creado (estado_id, creado_en)`).
- Mido con datos reales: si `EXPLAIN` marca `type: ALL` o `Extra: Using
  filesort`, es señal de que hay que optimizar **antes** de escalar.

### 2. El pool de conexiones (10 conexiones fijas)

El pool está configurado con `connectionLimit: 10` (`backend/src/db/pool.ts`).
Con 5,000 usuarios, las peticiones concurrentes superan eso: las conexiones se
acaban y cada petición espera (`waitForConnections: true`), lo que se traduce en
tiempos de respuesta crecientes y, en el peor caso, agotar el tiempo de espera.

**Anticipación**: es un número que puedo ajustar y medir; conviene monitorear el
uso del pool y subir el límite de forma controlada (dentro del límite de MySQL),
no adivinar.

### 3. El detalle de pedido consultado N veces (patrón N+1)

Para armar un pedido se hace una consulta de cabecera y otra de partidas. Si en
algún punto se lista *N* pedidos y por cada uno se consulta su detalle, son
2×N consultas. A 5,000 usuarios eso se nota de inmediato.

**Anticipación**: estructuras de datos — agrupar las partidas en un solo
`SELECT ... WHERE pedido_id IN (...)` y meterlas en un `Map` por `pedido_id`
(exactamente el patrón que ya usa `pedidos.service.ts` con
`partidas.get(f.id)`). Si la IA propone un ciclo que vuelve a consultar por
cada fila, lo regreso.

### 4. Notificaciones y correo bloqueando la respuesta

Si el aviso de “pedido listo” o el correo se envían dentro de la petición y el
proveedor tarda o falla, la respuesta se retrasa o cae.

**Anticipación**: ya existe el control — el aviso **nunca** bloquea ni revierte
la transición (RF-04); si falla, el pedido igual queda en `Listo`. Hay que
mantener esa separación al agregar más volumen de avisos.

## Tabla resumen — señal temprana, medición y acción

| Señal temprana | Qué mido | Acción preventiva |
|---|---|---|
| La pantalla de cocina tarda más en cargar | `EXPLAIN` de la consulta de cola (`type`, `key`, `Extra`) y tiempo de respuesta | Agregar/ajustar índice compuesto; revisar el `ORDER BY` |
| `Using filesort` o `Using temporary` en el plan | `EXPLAIN` de las consultas de listado | Índice que cubra filtro + orden |
| Peticiones esperando conexión | Uso del pool (`connectionLimit: 10`) y latencia bajo carga | Subir el límite de forma controlada + cachear lecturas de catálogo |
| Muchas consultas por request | Conteo de queries por petición (patrón N+1) | Un solo `SELECT ... IN (...)` + `Map` en memoria |
| Respuestas lentas al cambiar estado | Duración de las transacciones y bloqueos `FOR UPDATE` | Mantener transacciones cortas; no hacer I/O externo dentro de ellas |
| Avisos/correos que frenan la UI | Tiempo de la ruta de notificación | Enviar fuera de la ruta crítica (ya separado en RF-04) |

## Lo que NO haría

- No “optimizar a ciegas”: sin `EXPLAIN` y sin medición, cualquier cambio de
  índice es una apuesta.
- No meter un ORM ni una caché solo porque ahora hay más usuarios: primero
  índices y consultas bien formadas, que es lo que ya sé revisar.
- No esperar a que la app se caiga: las señales de la tabla de arriba se miden
  **antes** de llegar a 5,000 usuarios.

---

> 📸 **Captura 1** — `docs/evidencias/actividades/03-explain-antes.png`
> Salida de `EXPLAIN` de la consulta de listado de pedidos (la de
> `filasOperativas`), mostrando el plan de ejecución: tabla usada, posible
> recorrido completo y si aparece `Using filesort`.

> 📸 **Captura 2** — `docs/evidencias/actividades/03-pool-conexiones.png`
> `backend/src/db/pool.ts` abierto en VS Code, visible la línea
> `connectionLimit: 10` (y `waitForConnections: true`).
