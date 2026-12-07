/**
 * Service worker del sistema de pedidos de la Cafetería ITSH (spec 015,
 * research R5). Escrito a mano, sin Workbox ni dependencias (§22).
 *
 * Estrategias por tipo de petición (sólo GET del mismo origen):
 *  - Navegaciones (abrir la app): red primero; sin red, el shell cacheado.
 *  - `/assets/*`, iconos, `/icons.svg`, `/favicon.svg`, `/uploads/*`:
 *    caché primero (los nombres son inmutables: Vite les pone hash y las
 *    imágenes llevan UUID).
 *  - `/api/menu*` y `/api/auth/me`: red primero con respaldo en caché, para
 *    poder mostrar el último menú y conservar la sesión sin conexión.
 *  - Todo el resto de `/api/*` NO se intercepta: pedidos, pagos y caja
 *    siempre exigen red y nunca deben servirse de caché.
 *
 * Al publicar cambios de estrategia hay que subir VERSION: `activate`
 * borra las cachés de versiones anteriores.
 */

const VERSION = 'v1'

/** Shell, iconos y archivos estáticos (incluye las fotos de platillos). */
const CACHE_ESTATICOS = `cafeteria-estaticos-${VERSION}`
/** Respuestas de API que sí pueden resolverse sin conexión. */
const CACHE_DATOS = `cafeteria-datos-${VERSION}`

/** Archivos que se cachean al instalar (shell mínimo instalable). */
const PRECACHE = [
  '/',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons.svg',
  '/icono-192.png',
  '/icono-512.png',
  '/icono-maskable-512.png',
  '/apple-touch-icon.png',
]

/** `cache.add` tolerante: un recurso ausente no debe tumbar la instalación. */
function precachear(cache, url) {
  return cache.add(url).catch(() => undefined)
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_ESTATICOS)
      await Promise.all(PRECACHE.map((url) => precachear(cache, url)))
      // Toma el control sin esperar a que se cierren las pestañas viejas.
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const vigentes = [CACHE_ESTATICOS, CACHE_DATOS]
      const nombres = await caches.keys()
      await Promise.all(
        nombres
          .filter((nombre) => !vigentes.includes(nombre))
          .map((nombre) => caches.delete(nombre)),
      )
      await self.clients.claim()
    })(),
  )
})

/** Respuesta JSON de error con el formato de la API (reglas §15). */
function respuestaSinConexion() {
  return new Response(
    JSON.stringify({
      error: {
        code: 'sin_conexion',
        message: 'No hay conexión a internet. Revisa tu red e inténtalo de nuevo.',
      },
    }),
    { status: 503, headers: { 'Content-Type': 'application/json' } },
  )
}

/** Red primero; si falla, la copia en caché (datos que sirven offline). */
async function redPrimero(request, nombreCache) {
  const cache = await caches.open(nombreCache)
  try {
    const respuesta = await fetch(request)
    if (respuesta && respuesta.ok) {
      // Se guarda una copia sin consumir la respuesta que recibe la página.
      cache.put(request, respuesta.clone()).catch(() => undefined)
    }
    return respuesta
  } catch {
    const cacheada = await cache.match(request)
    return cacheada ?? respuestaSinConexion()
  }
}

/** Red primero para navegaciones; sin red, el shell cacheado en `/`. */
async function navegacionPrimero(request) {
  try {
    return await fetch(request)
  } catch {
    const shell = await caches.match('/')
    return shell ?? respuestaSinConexion()
  }
}

/** Caché primero; si no está, se pide a la red y se guarda. */
async function cachePrimero(request, nombreCache) {
  const cache = await caches.open(nombreCache)
  const cacheada = await cache.match(request)
  if (cacheada) return cacheada
  try {
    const respuesta = await fetch(request)
    if (respuesta && respuesta.ok) {
      cache.put(request, respuesta.clone()).catch(() => undefined)
    }
    return respuesta
  } catch {
    return new Response('', { status: 504, statusText: 'Sin conexión' })
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event

  // Sólo lecturas del mismo origen: POST/PATCH/DELETE nunca se tocan.
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Abrir la app (incluye deep links de React Router).
  if (request.mode === 'navigate') {
    event.respondWith(navegacionPrimero(request))
    return
  }

  // API: sólo menú y sesión se resuelven offline.
  if (url.pathname.startsWith('/api/')) {
    if (
      url.pathname === '/api/menu' ||
      url.pathname.startsWith('/api/menu/') ||
      url.pathname === '/api/auth/me'
    ) {
      event.respondWith(redPrimero(request, CACHE_DATOS))
    }
    // El resto de /api/* se deja pasar a la red sin interceptar.
    return
  }

  // Estáticos inmutables: assets con hash de Vite, iconos y fotos con UUID.
  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/uploads/') ||
    PRECACHE.includes(url.pathname)
  ) {
    event.respondWith(cachePrimero(request, CACHE_ESTATICOS))
  }
})
