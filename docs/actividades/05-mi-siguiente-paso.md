# Actividad 5 — Mi siguiente paso

**Proyecto**: Sistema de Pedidos Anticipados — Cafetería ITSH
**Fecha**: 2026-11-04

Hasta aquí mi trabajo fue mayormente CRUD: crear, leer, actualizar y borrar
pedidos, menús y usuarios. Este documento es mi **siguiente paso**: elegí el área
de **MCP (Model Context Protocol)**, la investigué, la explico con mis palabras y
propongo una práctica concreta en mi proyecto.

---

## 1. Qué es MCP, explicado con mis palabras

**MCP (Model Context Protocol)** es un estándar para conectar agentes de IA con
herramientas y datos externos de forma uniforme. Antes de MCP, cada integración
era a medida: para que un agente viera mi menú habría que escribir una
conexión especial para cada caso. Con MCP, el que tiene los datos (mi
servidor) expone una interfaz estándar, y el que usa la IA (el cliente/agent)
habla ese estándar sin importar de qué servidor se trate.

Para mí es como un **enchufe universal**: mi servidor MCP se enchufa a
cualquier agente compatible, y mi agente se enchufa a cualquier servidor
compatible.

Tres conceptos básicos:

- **Tools (herramientas)**: funciones que el agente puede llamar (p. ej.
  `consultar_menu_dia`).
- **Resources (recursos)**: datos que el servidor pone a disposición para que el
  agente los lea (p. ej. el menú de hoy).
- **Cliente/servidor**: el servidor expone capacidades; el agente (cliente) las
  invoca. La autorización y los permisos los define quien pone el servidor.

## 2. ¿Cómo lo puedo o podría aplicar en mi proyecto?

**De dónde vengo**: hasta ahora, si un usuario (o yo) quería consultar el menú,
se hacía por la API REST del proyecto (`GET /api/menu`, rutas de
`backend/src/routes/menu.routes.ts`), que es exactamente el CRUD tradicional.

**Lo que MCP agrega**: permitir que un **agente** consulte mi menú y responda
preguntas sin que yo tenga que escribir una integración a medida. Ejemplo
concreto para mi cafetería:

> Pregunta al agente: *“¿Qué platillos hay hoy y cuánto cuestan?”*
> El agente llama a mi tool `consultar_menu_dia` → mi servidor consulta
> `menu_dia` + `platillo` en MySQL → el agente responde con los platillos y
> precios del día.

La práctica **no** consiste en un CRUD más: consiste en un **servidor que
permite al agente consultar mi menú**, exponiendo una interfaz estándar que un
agente entiende sin conocer mi API REST.

**Idea ampliada (misma línea)**: que el agente también pueda responder “¿ya está
listo mi pedido?” leyendo el estado del pedido del usuario autenticado —
siempre con permisos de lectura y sin tocar estados ni pagos.

## 3. Práctica propuesta en mi proyecto

**Nombre**: servidor MCP de consulta de menú para el agente.

**Qué hace**:

1. Un servidor MCP (Node/TypeScript, igual que el resto del backend) que se
   conecta a la misma BD `cafe_itsh` usando el `pool` existente.
2. Expone **una tool**: `consultar_menu_dia` → devuelve fecha, platillo,
   precio y disponibilidad del menú del día (misma consulta que ya usa
   `menu.service`).
3. Un agente (cliente MCP) se conecta y puede hacer la pregunta de arriba.
4. **Solo lectura**: el servidor no crea, modifica ni borra nada.

**Qué NO hace la práctica**: no escribe en la BD, no ve contraseñas, no ve
pagos, no expone datos de usuarios.

**Pasos de implementación (orden que seguiría)**:

1. Investigar la spec oficial de MCP (`modelcontextprotocol.io`) y elegir el SDK
   oficial de TypeScript.
2. Definir el contrato de la tool `consultar_menu_dia` (parámetros y salida).
3. Escribir el servidor reutilizando `pool.ts` y la consulta de menú existente.
4. Probar con un cliente MCP local: preguntar por el menú y verificar la
   respuesta.
5. Documentar la práctica y sus permisos (abajo).

## 4. Documento de permisos: qué permisos le di y por qué

**Principio aplicado**: mínimo privilegio — el servidor MCP recibe **solo lo
necesario** para hacer su única función.

| Permiso / acceso | ¿Se le da? | Por qué |
|---|---|---|
| **Lectura de `menu_dia` y `platillo`** | ✅ Sí | Es justamente lo que debe consultar la tool `consultar_menu_dia`. |
| Escritura en `menu_dia` / `platillo` | ❌ No | El agente no administra el menú; eso lo hace el admin por la UI. |
| Lectura de `usuario` (correos, contraseñas) | ❌ No | Dato personal sin necesidad para consultar el menú. |
| Lectura de `pago` | ❌ No | Información financiera; nada que ver con el menú. |
| Escritura en `pedido` / cambio de estados | ❌ No | Un agente no debe mover estados de pedidos: rompería la máquina de estados. |
| Acceso a variables de entorno completas (`.env`) | ❌ No | Solo recibe lo justo para conectar (nombre de BD y credenciales de solo lectura si aplica). |
| Credenciales de producción | ❌ No | Se prueba en local/entorno de desarrollo; secretos solo en `.env`. |
| Ejecución de comandos arbitrarios | ❌ No | El servidor no expone shell ni ejecución de código. |

**Justificación en una frase**: *doy lectura al menú porque esa es la función
del agente, y nada más, porque el mínimo privilegio hace que un error del
agente no pueda convertirse en un incidente de datos o de dinero.*

---

## Resumen

- **Área elegida**: MCP (Model Context Protocol).
- **Qué es (mis palabras)**: un estándar tipo “enchufe universal” para que los
  agentes de IA usen herramientas y datos externos sin integraciones a medida.
- **Aplicación en mi proyecto**: un servidor MCP que deja al agente consultar
  mi menú del día, más allá del CRUD tradicional.
- **Práctica**: servidor MCP de solo lectura para `consultar_menu_dia`,
  reutilizando el `pool` y la consulta de menú existentes.
- **Permisos**: lectura de `menu_dia`/`platillo` únicamente; sin pagos, sin
  usuarios, sin escritura, sin secretos de producción.

---

> 📸 **Captura 1** — `docs/evidencias/actividades/05-docs-mcp.png`
> Navegador en la documentación oficial de MCP (`modelcontextprotocol.io`),
> página de *Servers* o *Tools*, citada en el documento.

> 📸 **Captura 2** — `docs/evidencias/actividades/05-arquitectura-mcp.png`
> Diagrama (diagrams.net o Mermaid): **Agente (cliente MCP)** → **Servidor MCP
> (solo lectura)** → **MySQL `cafe_itsh` (`menu_dia`, `platillo`)**, con las
> restricciones de permisos etiquetadas.

> 📸 **Captura 3 (opcional)** — `docs/evidencias/actividades/05-mcp-menu-prototipo.png`
> Prototipo mínimo: el agente preguntando por el menú y la respuesta con los
> platillos del día. *(Si aún no está hecho, se indica “prototipo pendiente”.)*
