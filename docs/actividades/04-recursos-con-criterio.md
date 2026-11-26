# Actividad 4 — Recursos con criterio

**Proyecto**: Sistema de Pedidos Anticipados — Cafetería ITSH
**Fecha**: 2026-11-04

No todas las tareas necesitan la misma herramienta ni el mismo “nivel” de IA.
Usarlas con criterio significa saber **qué resuelvo bien con lo gratuito**, **dónde
me conviene pagar por algo más capaz** y **cómo cuido mi cuota** para no
gastarla en cosas que no la merecen.

## 1. Qué tareas resuelvo bien con herramientas gratuitas

| Tarea de mi proyecto | Herramienta gratuita | Por qué alcanza |
|---|---|---|
| **Pruebas unitarias y de integración** | Vitest + supertest (ya en el proyecto) | Corren en local, en serie, con la BD real; cubren los casos que importan (cobros duplicados, estados, permisos) |
| **README y documentación** | Editor de texto + plantillas | La documentación vive en el repo y se versiona con el código; no requiere nada de pago |
| **Lint y revisión automática de código** | ESLint + TypeScript (`npm run lint`, `npm run typecheck`) | Detectan errores de tipado y estilo antes de que lleguen a producción |
| **Control de versiones y CI** | Git + GitHub Actions | El pipeline corre en cada PR y falla si el gate está en rojo |
| **Migraciones y esquema de BD** | MySQL 8 + scripts npm (`migrate`, `seed`) | Idempotentes y repetibles; sin dependencias pagas |
| **Levantar y probar la app en local** | Vite, Express, MySQL local | Todo el ciclo de desarrollo cabe en la máquina |
| **Automatizar tareas repetitivas** | Scripts en el repo (`scripts/verify.mjs`) | Un solo comando verifica lint + tipos + pruebas |

## 2. En cuáles me ayudaría una herramienta más capaz

| Tarea | Qué aportaría algo más capaz |
|---|---|
| **Revisar el diseño completo de una feature** | Una IA con más contexto y capacidad puede leer la spec, el plan, los contratos y el código a la vez y señalar incoherencias entre ellos (p. ej. un criterio de aceptación sin prueba) |
| **Arquitectura transversal** | Decisiones que cruzan todo el sistema (dónde poner la lógica de estados, cómo separar notificaciones) se benefician de un análisis con más profundidad |
| **Auditoría de seguridad profunda** | Un análisis con herramientas especializadas (ZAP, Semgrep) o una IA con más capacidad encuentra patrones que el ojo no ve |
| **Especificar historias completas** | Redactar un `spec.md` completo con historias, FRs y criterios bien conectados a la spec maestra |

**Criterio**: lo gratuito para el día a día (código, pruebas, docs); lo más
capaz para **revisión y diseño**, que es donde un error sale caro.

## 3. Cómo cuido mi cuota

- **Tareas pequeñas con el spec como contexto**: en vez de mandar el repo
  entero, paso solo el archivo relevante — el `spec.md`, el `tasks.md` o el
  archivo de código a cambiar. Menos contexto, mejor respuesta y menos cuota.
- **Un objetivo por sesión**: “agregar la prueba de 9 y 11 minutos de
  anticipación”, no “mejorar todo el proyecto”.
- **Reutilizar el contexto**: si ya expliqué una decisión (p. ej. el formato de
  error), la dejo escrita en `docs/reglas.md` para no volver a explicarla.
- **No releer archivos grandes**: si un archivo es enorme, mando solo el
  fragmento que necesito (las líneas exactas), no el archivo completo.
- **Verificar antes de reintentar**: si la IA falla, reviso el error y doy la
  información precisa que falta, en lugar de repetir la misma petición.
- **Separar redacción de revisión**: genero el borrador con lo básico y reservo
  la capacidad “más cara” para la revisión final.

---

> 📸 **Captura 1** — `docs/evidencias/actividades/04-verify-completo.png`
> Salida de `node scripts/verify.mjs` en la raíz: lint → typecheck → pruebas en
> `backend/` y `frontend/`, todo en verde (31 archivos de prueba / 191 pruebas).

> 📸 **Captura 2** — `docs/evidencias/actividades/04-github-actions.png`
> Pestaña *Actions* de GitHub con el último workflow en verde: los 3 jobs
> (chequeo de `.env` versionado, frontend, backend con migrate + seed).
