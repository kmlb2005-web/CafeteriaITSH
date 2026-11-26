# Instrucciones para Claude — Presentación: Riesgos del Proyecto

## Tu tarea
Genera una presentación (en español) sobre el proyecto **"Sistema de Pedidos Anticipados — Cafetería ITSH"**, con el estilo visual de una **cuadrícula de 6 tarjetas** (grid 3×2) como la referencia dada:

- Tarjetas blancas con bordes redondeados suaves y sombra ligera
- Título de tarjeta en **azul bold** numerado (1–6)
- Descripción corta en gris oscuro
- Fondo claro, tipografía limpia (estilo shadcn/ui o Tailwind)
- Cada riesgo debe tener: **título + descripción breve** en la tarjeta, y un detalle de ejemplo real del proyecto en una diapositiva complementaria

Formato de salida: HTML+Tailwind (una sola página) o Markdown para slides — indícalo tú al iniciar.

---

## Contexto del proyecto

- **Qué es**: sistema web de pedidos anticipados para la cafetería del Instituto Tecnológico Superior de Huauchinango (ITSH). Alumnos y docentes piden y pagan por adelantado con **mínimo 10 minutos de anticipación** y reciben aviso cuando está listo, sin interrumpir el servicio de mostrador.
- **Roles / rutas** (una sola app): Admin `/admin`, Caja `/caja`, Cocina `/cocina`, Cliente `/menu` y `/mis-pedidos`.
- **Estados de pedido**: Pendiente, Pagado, En preparación, Listo, Entregado, Cancelado.
- **Stack**: React + TypeScript + Vite + Tailwind/shadcn (frontend), Express + TypeScript + zod + JWT (backend), MySQL 8 sin ORM, dos paquetes npm independientes.
- **Proceso**: metodología speckit por sprints (spec → plan → tasks → implementar con tests → demo → informe).
- **Estado actual**: MVP (sprints 1–5) completo y demo aprobada el 2026-10-13; Sprint 6 (gate + CI) y Sprint 7 (QA cliente) cerrados el 2026-11-03/04. Sprints 8–11 (QA de caja/cocina/admin/proceso) planificados.
- **Calidad hoy**: 31 archivos de prueba / **191 pruebas**, gate único `node scripts/verify.mjs` (lint + typecheck + pruebas), CI con 3 jobs, 5 requisitos RF-01…RF-05 aprobados, 6 incidencias cerradas, 0 defectos abiertos.
- **Naturaleza académica**: presupuesto y tiempos limitados, validación final con la patrocinadora del proyecto.

---

## Diapositiva 1 — Portada
**Riesgos del Proyecto: Sistema de Pedidos Anticipados — Cafetería ITSH**
Subtítulo: "Lecciones al desarrollar con IA en un proyecto académico con recursos, tiempo y alcance acotados."

## Diapositiva 2 — El proyecto en cifras
- 4 roles, 1 app, 6 estados de pedido
- 191 pruebas / 31 archivos de prueba
- 5 requisitos aprobados, 6 incidencias cerradas, 0 defectos abiertos
- 7 sprints completados (MVP + QA base + QA cliente)

## Diapositivas 3–8 — Los 6 riesgos (grid 3×2 en una vista resumen + 1 diapositiva por riesgo)

### 1. Escasez de Recursos
**Tarjeta**: "Agotar cuota de tokens en IA o límites del tier gratuito de la BD."
**Ejemplos reales del proyecto**:
- La cuenta de GitHub quedó **bloqueada por facturación** → los runners hospedados dejaron de funcionar y el CI migró a un **runner self-hosted local** (`cafeteria-itsh-win`, Windows + MySQL de la máquina).
- Estrategia de "cuidar la cuota" de IA: pasar solo el archivo relevante (no el repo entero), un objetivo por sesión, no releer archivos grandes, separar redacción de revisión.
- Presupuesto MVP acotado: hosting gratuito/bajo costo, MySQL 8 **local** en vez de instancia de pago.

### 2. Contratiempos Operativos
**Tarjeta**: "Fallas de internet en plantel o incompatibilidad de versiones."
**Ejemplos reales del proyecto**:
- **MySQL 8 vivo + `backend/.env` obligatorios**: sin ellos la app hace `process.exit(1)` al arrancar → tests y dev fallan.
- **Node 26 rompió `localStorage` en jsdom** → 9 pruebas de frontend fallaron; se fijó **Node 20** en CI.
- Entorno Windows hostil al CI: `ExecutionPolicy RemoteSigned`, `bash` era el stub de WSL, chequeo de `.env` migrado a PowerShell.
- Falla de CI por limpieza de pruebas: el `afterAll` borraba `menu_dia` referenciados por pedidos → error de clave foránea (acotado en Sprint 7).
- Conectividad intermitente en el plantel como restricción de diseño (el sistema no pierde pedidos).

### 3. Bajo Desempeño
**Tarjeta**: "Código de IA lento, consultas SQL sin índices o falta de pruebas."
**Ejemplos reales del proyecto**:
- Consulta de la cola de cocina (`JOIN … ORDER BY creado_en`) puede caer en `type: ALL` / `Using filesort` al crecer el volumen → candidata a índice compuesto `idx_pedido_estado_creado`; regla: **`EXPLAIN` antes de aceptar índices de la IA**.
- **Pool con `connectionLimit: 10`** como límite de concurrencia; patrón **N+1** en detalle de pedidos detectado.
- Faltas de pruebas documentadas como defectos: D-02 (sin prueba de concurrencia), O-01 (sin casos borde 9/11 min), O-02 (sin prueba de excepción) — todas cerradas con pruebas nuevas.
- Metas aún por medir: −50 % de espera en caja en recesos, 100 % de pedidos con ≥10 min.

### 4. Falta de Claridad
**Tarjeta**: "Prompts ambiguos que hacen que la IA invente requisitos."
**Ejemplos reales del proyecto**:
- **D-04 — evidencia inventada**: la matriz citaba un archivo `avisos.test.ts` que *"no existe y nunca existió"* (`git log --all` sin resultados) — la IA/documentación inventó un caso de prueba.
- **D-01 — criterio ambiguo**: el mensaje 409 "Ese correo ya está registrado" contradecía el criterio de no revelar existencia de cuentas; se cerró aclarando el spec.
- **D-03**: la matriz citaba `services/cocina.ts` (no existe; el real es `pedidos.service.ts`).
- Herramientas de control: `/speckit.clarify` y `/speckit.analyze` para detectar ambigüedades, checklist de requirements "testable and unambiguous", y SC-004: *"sin comandos inexistentes ni conteos desactualizados"*.

### 5. Corrupción del Alcance
**Tarjeta**: "Añadir funciones extra que la IA genera fácil sin terminar el MVP."
**Ejemplos reales del proyecto**:
- Constitución §I **NO NEGOTIABLE**: lista cerrada de 10 funcionalidades; *"cualquier funcionalidad fuera de ese alcance MUST recibir aprobación previa"* — razón: *"el alcance sin control destruye la viabilidad económica y la entrega"*.
- Cortafías por sprint en `docs/sprints.md`: cada sprint declara **"No entra"** (sprint 1 sin menú/pedidos; sprint 5 sin reseñas, inventario ni puntos de lealtad).
- Roadmap de calidad 6–11: *"No se agrega funcionalidad nueva: sólo aseguramiento"*.
- Riesgo explícito documentado: que la IA **recorte validaciones** para "optimizar" (validación de pago, máquina de estados).
- Rediseño UI acotado: *"Solo interfaz, sin funcionalidad nueva de backend"*.

### 6. Costos y Tiempo
**Tarjeta**: "Ignorar las horas de depuración y las holguras."
**Ejemplos reales del proyecto**:
- **12 commits en un solo día (2026-11-03)** dedicados a depuración: bloqueo de facturación de GitHub → CI en runner local; PowerShell RemoteSigned; Node 26 vs jsdom; fix de `migrate.mjs`; pruebas de bordes y cobros simultáneos.
- **6 incidencias de calidad (D-01…D-04, O-01, O-02) cerradas en 2 días** — rework concentrado.
- Plan original: 5 sprints × 2 semanas (10 semanas); el MVP se entregó completo el primer día de desarrollo (2026-10-13) — planificación vs. realidad divergen.
- Sprint 7 cerrado el 2026-11-04, una semana antes de su ventana planificada (11-09 → 11-15) — holguras mal estimadas en ambos sentidos.
- Restricciones de la constitución: presupuesto y tiempos limitados, capacitación limitada del personal.

## Diapositiva 9 — Cómo se mitiguó (controles)
- **Recursos**: runner self-hosted local; tier gratuito priorizado (Vitest, ESLint, Git+Actions gratuitos); MySQL local.
- **Operativo**: gate único `node scripts/verify.mjs`; Node 20 fijado en CI; migraciones idempotentes; pruebas en serie con patrón `test-*@example.com` limpio en `afterAll`.
- **Desempeño**: 191 pruebas; `EXPLAIN` obligatorio; índices en baseline; pool limitado.
- **Claridad**: speckit (clarify/analyze), specs con checklists, evidencias verificadas con `git log`.
- **Alcance**: constitución NO NEGOTIABLE + sección "No entra" por sprint + trazabilidad obligatoria a `docs/reglas.md`.
- **Costo/tiempo**: sprints cortos con demo, informes por sprint, matriz de calidad con fechas de cierre.

## Diapositiva 10 — Lecciones aprendidas
1. La IA traslada la responsabilidad, no la elimina (actividad 02 del proyecto).
2. Toda evidencia debe ser verificable: si el archivo no existe en `git log`, no existe.
3. Fija las versiones (Node, dependencias) antes de que el entorno te las cambie.
4. El alcance cerrado es lo que sostiene un MVP con presupuesto académico.
5. Presupuesta horas de depuración: el CI en Windows/self-hosted costó un día completo.

## Diapositiva 11 — Cierre
"Riesgos identificados, controles implementados, 0 defectos abiertos."
Sistema de Pedidos Anticipados — Cafetería ITSH · ITSH Huauchinango · 2026
