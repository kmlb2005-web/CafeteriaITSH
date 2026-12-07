/**
 * Registro del service worker y utilidades de caché de sesión (spec 015,
 * research R7). El SW sólo se registra en producción: en desarrollo, Vite
 * sirve módulos sin hash y una caché de assets acabaría sirviendo código
 * viejo entre recargas.
 */

/** Caché de datos que usa `public/sw.js` (mismo nombre, sin importar el TS). */
export const CACHE_DATOS = 'cafeteria-datos-v1'

/** Ruta cuya copia en caché permite arrancar con sesión sin conexión. */
const RUTA_SESION = '/api/auth/me'

interface OpcionesRegistro {
  /** Permite forzar el registro en pruebas (por defecto, sólo producción). */
  esProduccion?: boolean
}

/**
 * Registra `/sw.js` si el navegador lo soporta. Nunca lanza: sin service
 * worker la app funciona igual, sólo se pierde el modo sin conexión.
 */
export async function registrarServiceWorker({
  esProduccion = import.meta.env.PROD,
}: OpcionesRegistro = {}): Promise<ServiceWorkerRegistration | undefined> {
  if (!esProduccion) return undefined
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return undefined
  }
  try {
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' })
  } catch {
    return undefined
  }
}

/**
 * Borra la copia cacheada de `/api/auth/me` al cerrar sesión (FR-013): si
 * quedara, un logout sin conexión "reviviría" la sesión al recargar.
 */
export async function invalidarCacheSesion(): Promise<void> {
  if (typeof caches === 'undefined') return
  try {
    if (!(await caches.has(CACHE_DATOS))) return
    const cache = await caches.open(CACHE_DATOS)
    await cache.delete(RUTA_SESION)
  } catch {
    // Sin Cache Storage disponible: no hay nada que invalidar.
  }
}
