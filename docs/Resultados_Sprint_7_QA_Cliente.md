# Informe de resultados — Sprint 7: QA del cliente

## Datos del informe

| Campo | Valor |
|---|---|
| Proyecto | Sistema de Pedidos Anticipados — Cafetería ITSH |
| Sprint | 7 — QA del cliente |
| Feature Spec Kit | `specs/009-qa-cliente/` |
| Periodo de cierre | 3–4 de noviembre de 2026 |
| Fecha de cierre | 4 de noviembre de 2026 |
| Estado | Completado e integrado a `main` |
| PR de implementación | [#3 — QA del cliente](https://github.com/kmlb2005-web/CafeteriaITSH/pull/3) |
| PR de cierre documental | [#4 — Registrar cierre final](https://github.com/kmlb2005-web/CafeteriaITSH/pull/4) |

---

## 1. Resumen ejecutivo

El Sprint 7 verificó los comportamientos del rol alumno/docente en backend y frontend, cerró observaciones de la matriz de calidad y reunió evidencia visual del flujo de compra. La verificación cubrió permisos, errores sin filtración de información interna, continuidad del pedido cuando falla el aviso de correo, estados de pantalla y cálculo del carrito.

Se añadieron pruebas automatizadas, se documentó la revisión de usabilidad y se incorporaron seis capturas. Durante el CI se detectó que una rutina de limpieza de pruebas borraba renglones de menú que tenían pedidos asociados. Se corrigió para eliminar únicamente el renglón creado por la propia prueba. La prueba afectada pasó 9/9 casos; los PR #3 y #4 se integraron y el workflow posterior al merge en `main` pasó sus tres trabajos.

El sprint no añadió funcionalidad de negocio, dependencias ni cambios de esquema. El trabajo se mantuvo dentro del alcance de pruebas, evidencia y documentación previsto por la spec.

## 2. Contexto y objetivo

La feature `009-qa-cliente` fue el primer sprint de QA por rol. Su objetivo era obtener evidencia verificable de que el cliente:

- No puede acceder a las operaciones internas de caja, cocina y administración.
- Recibe respuestas de error con el formato común y sin detalles internos.
- Conserva su pedido en estado `Listo` aunque el proveedor de correo lance una excepción.
- Ve estados vacíos y errores recuperables en menú y mis pedidos.
- Puede revisar el total correcto del carrito y volver a su sección correspondiente si intenta entrar a una ruta de otro rol.
- Cuenta con evidencia visual y una revisión documentada de usabilidad.

La fuente de alcance y trazabilidad fue [la spec del sprint](../specs/009-qa-cliente/spec.md), junto con sus contratos y tareas.

## 3. Alcance

### Incluido

- Pruebas de integración backend para autorización del rol cliente y fallo del aviso por correo.
- Prueba unitaria del manejador central de errores.
- Pruebas de componentes para protección de rutas, menú, mis pedidos y total del carrito.
- Checklist manual basado en `docs/reglas.md` §19.
- Capturas del flujo del alumno en `docs/evidencias/cliente/`.
- Actualización de la matriz de calidad y cierre de O-02 y D-04.
- Corrección del cleanup de una prueba de integración detectada por CI.

### Fuera de alcance

- Cambios funcionales al flujo de compra o al sistema de autorización.
- Nuevas dependencias npm.
- Cambios de esquema o migraciones.
- Cambios a la pasarela de pago o integración con un proveedor real de correo.

## 4. Cambios implementados y explicación

### 4.1 Backend: permisos del rol cliente

Se creó `backend/tests/integration/permisos-cliente.test.ts`. Las pruebas registran una cuenta de cliente aislada, obtienen su cookie de sesión y envían solicitudes a rutas internas.

Se comprueba:

1. Sin cookie, una ruta protegida responde `401` con código `no_autorizado`.
2. Con sesión de rol `usuario`, cinco rutas internas responden `403` con código `prohibido`:
   - `GET /api/caja/pedidos/listos`
   - `POST /api/caja/pedidos`
   - `POST /api/cocina/pedidos/:id/estado`
   - `GET /api/admin/platillos`
   - `GET /api/usuarios`
3. Las respuestas tienen el sobre `{ error: { code, message } }` y las solicitudes denegadas no crean pedidos.

La verificación prueba las guardias existentes: no modifica el middleware ni agrega rutas.

### 4.2 Backend: error del aviso de correo

Se amplió `backend/tests/integration/mis-pedidos.test.ts` para simular que el adaptador de correo lanza una excepción mediante `correoMock.mockRejectedValue(...)`.

El escenario comprueba que, al avanzar el pedido a `Listo`:

- La operación responde `200`.
- El cliente sigue viendo el pedido como `Listo`.
- El fallo no se propaga como error 500 ni revierte la transición.
- El detalle interno no se expone en la respuesta pública.

Esto cerró la observación O-02, que estaba abierta porque se había probado una respuesta controlada de fallo del proveedor, pero no una excepción lanzada por el adaptador.

### 4.3 Backend: formato y privacidad de errores

Se creó `backend/tests/unit/error.test.ts`, que invoca el manejador central de errores con seis casos: `ApiError` 403, `ZodError` 400, error de clave duplicada MySQL 409, error genérico 500, ausencia de filtraciones del stack y ruta 404.

Los casos verifican que el cuerpo solo contenga `error`, y que dentro existan únicamente `code` y `message`. También comprueban que no se filtren `stack`, rutas, `node_modules`, SQL ni mensajes crudos de MySQL. Los detalles técnicos permanecen en el registro del servidor.

### 4.4 Frontend: protección de rutas por rol

Se amplió `frontend/src/routes/ProtectedRoute.test.tsx` con dos situaciones cruzadas:

- Sesión de cajero al entrar a una ruta del cliente: se deniega el acceso y el enlace de retorno apunta a `/caja`.
- Sesión de alumno al entrar a una ruta de caja: se deniega el acceso y el enlace de retorno apunta a `/menu`.

El producto muestra una pantalla de acceso denegado con un enlace a la sección propia; las pruebas documentan ese comportamiento existente.

### 4.5 Frontend: menú, pedidos y total del carrito

Se revisaron y ejecutaron pruebas de:

- `MenuPage.test.tsx`: catálogo, disponibilidad, menú vacío y error de red con opción de reintento.
- `MisPedidosPage.test.tsx`: estado vacío y error de carga con reintento.
- `CheckoutBar.test.tsx`: conteo, total, botón de acción y disposición móvil.
- `MenuPage.test.tsx`: al agregar y quitar partidas, el total vuelve a la suma correcta.

No se cambió el cálculo comercial ni se incorporó una interacción nueva fuera del comportamiento de la aplicación.

### 4.6 Evidencia manual y menú de demostración

Se completó `docs/checklist-usabilidad-cliente.md` y se añadieron seis capturas PNG a `docs/evidencias/cliente/`. Los originales JPEG se conservaron además de las copias PNG que exige la spec.

Para facilitar las capturas se publicaron en el menú local ocho platillos del catálogo seed, con sus precios base y dos artículos destacados como especiales. Fue preparación de datos de demostración local; no requirió migración ni cambio de esquema.

### 4.7 Corrección del cleanup detectada por CI

En la primera ejecución del CI sobre el commit de evidencia, `mis-pedidos.test.ts` falló en `afterAll`. La limpieza borraba todas las filas de `menu_dia` correspondientes a la fecha de recolección. Los pedidos de demostración referenciaban algunos de esos renglones, por lo que MySQL rechazó el borrado por clave foránea.

Se limitó la limpieza a la fecha y al platillo creado por esa prueba. Así se preservan los demás renglones del menú y las pruebas continúan eliminando sus propios datos. Después del ajuste, la prueba afectada pasó **9 de 9** casos y el CI volvió a verde.

## 5. Trazabilidad de requerimientos

| Requisito | Qué se verificó o entregó | Evidencia principal | Resultado |
|---|---|---|---|
| FR-001 | 401 sin sesión y 403 del cliente contra cinco rutas internas; sin cambios de datos | `permisos-cliente.test.ts` | Cumplido |
| FR-002 | El pedido queda `Listo` si el adaptador de correo lanza una excepción | `mis-pedidos.test.ts` | Cumplido; O-02 cerrado |
| FR-003 | Sobre de error exacto y ausencia de trazas/detalles de BD | `error.test.ts` | Cumplido |
| FR-004 | Estados vacíos y errores recuperables en menú y mis pedidos | Pruebas de `MenuPage` y `MisPedidosPage` | Cumplido |
| FR-005 | Acceso denegado por rol y enlace de vuelta a la sección propia | `ProtectedRoute.test.tsx` | Cumplido |
| FR-006 | El total se actualiza al agregar y quitar partidas | `MenuPage.test.tsx` / `CheckoutBar.test.tsx` | Cumplido |
| FR-007 | Revisión de seis criterios de usabilidad de §19 | `checklist-usabilidad-cliente.md` | 6/6 aprobados |
| FR-008 | Capturas del flujo guardadas en la ubicación convenida | `docs/evidencias/cliente/` | 6 capturas verificadas |
| FR-009 | Filas RF-01, RF-02 y RF-04 aprobadas; O-02 y D-04 cerrados | `Matriz_de_calidad.md` | Cumplido |
| FR-010 | Sin dependencias, cambios de esquema ni expansión del MVP | `package.json`, migraciones y alcance del sprint | Cumplido |

## 6. Evidencia visual

### Carpeta y formato

Guardar las capturas dentro de:

```text
docs/evidencias/cliente/
```

La spec pide imágenes PNG con los nombres exactos de la tabla. En Windows, toma la captura con Recortes o la herramienta de captura de pantalla y guárdala como PNG. Si la herramienta la guarda primero como JPEG, conviértela a PNG; no basta con cambiar la extensión del archivo. Se pueden conservar ambos formatos, pero el informe y la matriz deben enlazar los PNG.

### Lista de capturas

| N.º | Nombre exacto | Preparación y contenido que debe verse |
|---:|---|---|
| 1 | `01-login.png` | Abrir `/login`. Mostrar el formulario de inicio de sesión. No debe verse ninguna contraseña sin enmascarar, token ni dato personal real. |
| 2 | `02-menu.png` | Iniciar sesión con el alumno de demostración y abrir `/menu`. Mostrar el título del menú y varios platillos con nombre, precio y, si aplica, distintivo «Especial». |
| 3 | `03-carrito-stepper.png` | En `/menu`, agregar al menos un platillo y ajustar su cantidad con el control `+`/`−`. Dejar visible la cantidad seleccionada y el total o la barra para revisar el pedido. |
| 4 | `04-confirmar-pedido.png` | Mostrar la confirmación final del pedido de demostración: folio, estado, platillos, total y hora de recolección. Usa el pedido ya creado; no generes otro únicamente para repetir la captura. |
| 5 | `05-estado-anticipacion-10-min.png` | En la pantalla de revisión, dejar visible el aviso de que se requieren al menos 10 minutos de anticipación. Si se captura el rechazo de una hora menor al mínimo, mostrar el mensaje de validación y no continuar ni crear el pedido. |
| 6 | `06-mis-pedidos-listo.png` | Abrir «Mis pedidos» con un pedido que ya esté en estado **Listo**. Dejar visibles la etiqueta de estado y el aviso «¡Listo para recoger!». Evitar datos reales de otras personas. |

### Recomendaciones de captura

- Capturar la ventana completa de la aplicación para conservar el contexto de navegación; evitar incluir herramientas de desarrollo, terminales, variables de entorno o notificaciones del sistema.
- Usar la cuenta de demostración y datos ficticios. No mostrar contraseñas, cookies, tokens ni información personal real.
- Mantener una escala de pantalla legible y no recortar los textos que prueban el estado o la validación.
- En la captura 5, el criterio es documentar la regla de 10 minutos. El aviso informativo que aparece antes de confirmar es evidencia válida; no es necesario crear un pedido inválido.
- En la captura 6, el estado requerido es **Listo**. Un pedido **Pagado** o **Entregado** no sustituye esta evidencia.

### Archivos incorporados

| Archivo | Resultado que respalda |
|---|---|
| [`01-login.png`](evidencias/cliente/01-login.png) | Formulario de inicio de sesión del alumno de demostración |
| [`02-menu.png`](evidencias/cliente/02-menu.png) | Menú del día, precios y artículos especiales |
| [`03-carrito-stepper.png`](evidencias/cliente/03-carrito-stepper.png) | Cantidades modificadas en los controles del carrito |
| [`04-confirmar-pedido.png`](evidencias/cliente/04-confirmar-pedido.png) | Resumen y confirmación del pedido |
| [`05-estado-anticipacion-10-min.png`](evidencias/cliente/05-estado-anticipacion-10-min.png) | Aviso de anticipación mínima de 10 minutos en la pantalla de confirmación |
| [`06-mis-pedidos-listo.png`](evidencias/cliente/06-mis-pedidos-listo.png) | Pedido visible en estado **Listo** |

## 7. Pruebas y resultados

### 7.1 Pruebas focalizadas del sprint

| Paquete | Archivos | Casos en los archivos | Resultado registrado |
|---|---|---:|---|
| Backend | `permisos-cliente.test.ts` (3), `mis-pedidos.test.ts` (9), `error.test.ts` (6) | 18 | T007 marcada en verde |
| Frontend | `ProtectedRoute.test.tsx` (5), `MenuPage.test.tsx` (7), `MisPedidosPage.test.tsx` (4), `CheckoutBar.test.tsx` (5) | 21 | T012 marcada en verde |
| Backend — regresión del cleanup | `mis-pedidos.test.ts` | 9 | Ejecución local: 9/9 pasaron |

Los conteos por archivo corresponden a los casos `it(...)` presentes en el código al preparar este informe. Las tareas T007 y T012 registran la ejecución focalizada del conjunto correspondiente.

### 7.2 Gate y CI

| Verificación | Alcance | Resultado |
|---|---|---|
| `node scripts/verify.mjs` (T017) | Lint, tipos y pruebas en ambos paquetes | Verde según las tareas del sprint |
| CI del PR #3 | Chequeo de secretos, frontend y backend con MySQL | 3/3 trabajos verdes |
| CI del PR #4 | Chequeo de secretos, frontend y backend con MySQL | 3/3 trabajos verdes |
| CI posterior al merge en `main` | Workflow disparado por el merge final | 3/3 trabajos verdes |

Al corte del sprint, `AGENTS.md` registraba **31 archivos de prueba y 191 pruebas**: backend 11 archivos/99 pruebas y frontend 20 archivos/92 pruebas.

## 8. Checklist de usabilidad

El checklist de `docs/checklist-usabilidad-cliente.md` registra seis criterios aprobados:

1. Uso de Tailwind CSS y componentes UI del proyecto.
2. Áreas táctiles de al menos 44 px para steppers y CTA.
3. Presentación responsiva y móvil primero.
4. Navegación clara entre menú, carrito, confirmación, pago y mis pedidos.
5. Información legible de precios, disponibilidad, estados y errores.
6. Comunicación de la anticipación mínima de 10 minutos antes de confirmar.

## 9. Incidencias y defectos cerrados

| ID | Descripción | Resolución | Estado |
|---|---|---|---|
| O-02 | No estaba cubierta una excepción lanzada por el proveedor de avisos | Se agregó el mock con rechazo y se comprobó respuesta 200 y estado `Listo` | Cerrado |
| D-04 | La matriz citaba `avisos.test.ts`, archivo inexistente | Se corrigió la evidencia para apuntar a la sección real de `mis-pedidos.test.ts` | Cerrado |
| CI / cleanup | Cleanup amplio eliminaba filas de menú ajenas a la prueba y referenciadas por pedidos | Se acotó la eliminación al platillo creado por la prueba | Corregido; prueba y CI verdes |

## 10. Integración y estado final

- El PR #3 integró las pruebas, la corrección del cleanup y las capturas.
- El PR #4 integró el cierre documental del sprint y el estado final de T020.
- `docs/sprints.md` registra Sprint 7 como completado el 2026-11-04.
- Las tareas T001–T020 de `specs/009-qa-cliente/tasks.md` están marcadas como completadas.
- La matriz no deja pendientes para el rol cliente: RF-01, RF-02 y RF-04 aprobados; O-02 y D-04 cerrados.

## 11. Conclusión

El Sprint 7 alcanzó sus criterios de aceptación: permisos y manejo de errores verificados, pantallas del cliente respaldadas por pruebas, checklist de usabilidad aprobado, evidencia visual incorporada y CI verde antes y después de integrar los PR. Los cambios quedaron en `main` sin introducir dependencias ni modificar el esquema de datos.

## 12. Referencias del repositorio

- [Spec del Sprint 7](../specs/009-qa-cliente/spec.md)
- [Tareas del Sprint 7](../specs/009-qa-cliente/tasks.md)
- [Contratos del rol cliente](../specs/009-qa-cliente/contracts/contratos-cliente.md)
- [Checklist de usabilidad](checklist-usabilidad-cliente.md)
- [Matriz de calidad](Matriz_de_calidad.md)
- [Roadmap de sprints](sprints.md)
