# Actividad 1 — Mi inventario

**Proyecto**: Sistema de Pedidos Anticipados — Cafetería ITSH
**Fecha**: 2026-11-04

A continuación presento mi inventario: las áreas de conocimiento que ya manejo, y
para cada una **una decisión concreta de mi proyecto** en la que me sirve para
dirigir o revisar el trabajo de la IA. La idea es simple: si sé qué busco, puedo
decirle a la IA qué haga y, sobre todo, revisar si lo que hizo está bien.

| Área de conocimiento | Qué sé (a mi nivel) | Decisión de mi proyecto donde me sirve para dirigir o revisar a la IA |
|---|---|---|
| **Bases de datos** | Sé que una consulta sin índice se vuelve lenta; sé qué es un `JOIN`, una transacción y una restricción `UNIQUE`. | Reviso las consultas que genera la IA: le pido el `EXPLAIN` antes de aceptar un `SELECT` nuevo y verifico que toque los índices ya creados (`idx_pedido_estado`, `idx_pedido_fecha_recoleccion`, `idx_pedido_usuario`). También reviso que no proponga “arreglar” un `UNIQUE KEY` para que pasen los tests. |
| **Índices y modelado** | Sé para qué sirve un índice, cuándo **no** conviene (tablas pequeñas, columnas de baja selectividad) y qué es un índice compuesto. | Cuando la IA propone un `ALTER TABLE ... ADD INDEX`, exijo que justifique con `EXPLAIN` que el índice se usa. Ejemplo real: en `pedido` ya están `idx_pedido_estado` y `idx_pedido_fecha_recoleccion`; si la IA pide un tercero sobre la misma columna, le pregunto por qué. |
| **Estructuras de datos** | Listas, mapas/hash, colas, complejidad O(n) vs O(1); cuándo una estructura es mejor que otra. | Reviso las propuestas de código: si la IA anida tres ciclos para cruzar pedidos con sus partidas, le pido reemplazarlo por un mapa (`Map`) de partidas por `pedido_id` — como ya se hace en `pedidos.service.ts` (`partidas.get(f.id)`). También reviso que la cola de cocina se ordene por llegada y no por inserción. |
| **Programación (TypeScript / JavaScript)** | Tipos, `async/await`, módulos ESM, manejo de errores, programación defensiva. | Exijo `strict` en el compiler (ya está en `backend/tsconfig.json`, junto con `noUncheckedIndexedAccess`) y que los imports entre archivos TS lleven extensión `.js` (ESM con `module: NodeNext`). Si la IA escribe `any` o un `catch` vacío, lo regreso. |
| **Ingeniería de software** | Ciclo de desarrollo, especificaciones, trazabilidad requisito → prueba, revisión por pares, integración continua. | Obligo a la IA a trabajar sobre specs, no sobre ideas sueltas: cada historia vive en `specs/00N-*/spec.md`, el trabajo se desglosa en `tasks.md` y nada se implementa sin prueba asociada. Reviso que cada tarea del `tasks.md` quede con su checkbox y su test. |
| **Pruebas de software** | Qué es una prueba unitaria vs. de integración, casos límite, reproducibilidad, datos de prueba aislados. | Reviso que la IA no “arregle” una prueba borrándola ni que deje datos sucios en la BD compartida: los registros de prueba usan correo `test-*@example.com` y se borran en `afterAll`, y los tests de integración corren en serie. |
| **Redes y HTTP** | Peticiones/responses, códigos de estado, headers, puertos, proxys, cookies. | Reviso el contrato de la API: códigos correctos (201 con folio, 400 si faltan los 10 minutos de anticipación, 409 en conflicto), el proxy de Vite (`/api` → `:3000`) y que la sesión viaje en cookie `HttpOnly` y no en `localStorage`. |
| **Seguridad** | Autenticación vs. autorización, hashing de contraseñas, JWT, mínimo privilegio, secretos fuera del código. | Reglas no negociables al revisar: contraseñas solo con **bcrypt** (nunca `md5`/`sha1`/en claro), secretos solo en `.env` (nunca commiteados), roles verificados en UI **y** API, y respuestas de error con el formato exacto `{ "error": { "code", "message" } }` sin stack traces (regla §15). |
| **Control de versiones (Git)** | Commits pequeños y descriptivos, revisar antes de integrar, historia de cambios. | Pido a la IA commits acotados por tarea (uno por checkbox del `tasks.md`), con mensaje en español que diga *qué* y *por qué*; desconfío de los “cambios de todo” que mezclan migración, lógica y UI. |
| **Documentación** | README, especificaciones, registros de decisiones, evidencia de calidad. | Exijo que los docs queden en español y actualizados en el mismo cambio; si la IA modifica un requisito, debe actualizar `docs/Matriz_de_calidad.md` o el spec, no dejar el texto viejo. |
| **UI / Frontend (React + Tailwind)** | Componentes, estado, rutas, responsive, accesibilidad básica. | Reviso que use los componentes existentes estilo shadcn/ui en vez de reinventar, que las rutas estén protegidas por sesión + rol (`ProtectedRoute`) y que los botones táctiles de caja y cocina sean ≥ 44 px (regla del proyecto). |
| **DevOps / automatización** | Scripts npm, pipelines, lint, tipado estático. | El gate antes de dar por terminada una tarea es único y automatizado: `node scripts/verify.mjs` (lint → typecheck → pruebas en backend y frontend). Si la IA dice “ya quedó”, corro eso; si falla, no está terminado. |

## Cómo uso este inventario en la práctica

El inventario no es una lista para presumir: es **mi lista de revisión**. Cuando
la IA me entrega algo, pregunto en este orden:

1. **¿La consulta es correcta y está indexada?** (bases de datos)
2. **¿La estructura de datos es la adecuada?** (estructuras)
3. **¿El código está tipado y es ESM correcto?** (programación)
4. **¿Está especificado y probado?** (ingeniería de software y testing)
5. **¿Respeta las reglas de seguridad?** (seguridad)
6. **¿Pasa el gate?** (`node scripts/verify.mjs`)

Si no sé la respuesta a alguno de esos puntos, ese es el área que tengo que
aprender o en la que no debería dejar que la IA decida sola.

---

> 📸 **Captura 1** — `docs/evidencias/actividades/01-esquema-indices.png`
> Archivo `migrations/001_crear_esquema.sql` abierto en VS Code, resaltando los
> índices de la tabla `pedido` (`idx_pedido_estado`, `idx_pedido_fecha_recoleccion`,
> `idx_pedido_usuario`, `idx_pedido_tipo`) y `uq_pago_pedido`.

> 📸 **Captura 2** — `docs/evidencias/actividades/01-explain-cola.png`
> Salida de `EXPLAIN SELECT ...` (lista de pedidos operativos, la de
> `pedidos.service.ts`) en Workbench o en el CLI de MySQL, mostrando que el plan
> usa `idx_pedido_estado` y **no** hace un recorrido completo de la tabla.

> 📸 **Captura 3** — `docs/evidencias/actividades/01-tsconfig-strict.png`
> `backend/tsconfig.json` abierto en VS Code con visibles las líneas
> `"strict": true` y `"noUncheckedIndexedAccess": true`.
