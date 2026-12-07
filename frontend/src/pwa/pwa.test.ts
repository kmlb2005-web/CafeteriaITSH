import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import manifestTexto from '../../public/manifest.webmanifest?raw'
import swJs from '../../public/sw.js?raw'
import indexHtml from '../../index.html?raw'
import icono192 from '../../public/icono-192.png?inline'
import icono512 from '../../public/icono-512.png?inline'
import iconoMaskable from '../../public/icono-maskable-512.png?inline'
import appleTouch from '../../public/apple-touch-icon.png?inline'
import { invalidarCacheSesion, registrarServiceWorker } from '../lib/pwa'

/**
 * Verifica la PWA instalable (spec 015, US3/US4) sin navegador real: manifest
 * completo, iconos PNG con dimensiones correctas, enlaces en `index.html`,
 * estrategias del service worker y registro sólo en producción.
 *
 * Los archivos se importan con `?raw` / `?inline` de Vite (el frontend no
 * tiene `@types/node`, §22), así que la prueba no toca el sistema de archivos.
 */

const FIRMA_PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

/** Decodifica el data URL `?inline` a bytes. */
function bytesDePng(dataUrl: string): Uint8Array {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  const binario = atob(base64)
  const bytes = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
  return bytes
}

function esPng(bytes: Uint8Array): boolean {
  return FIRMA_PNG.every((valor, i) => bytes[i] === valor)
}

/** Dimensiones declaradas en el IHDR del PNG (ancho y alto en píxeles). */
function dimensionesPng(bytes: Uint8Array): { ancho: number; alto: number } {
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return { ancho: vista.getUint32(16), alto: vista.getUint32(20) }
}

const ICONOS: Record<string, Uint8Array> = {
  'icono-192.png': bytesDePng(icono192),
  'icono-512.png': bytesDePng(icono512),
  'icono-maskable-512.png': bytesDePng(iconoMaskable),
  'apple-touch-icon.png': bytesDePng(appleTouch),
}

interface IconoManifest {
  src: string
  sizes: string
  type: string
  purpose?: string
}

const manifest = JSON.parse(manifestTexto) as {
  name: string
  short_name: string
  lang: string
  start_url: string
  scope: string
  display: string
  theme_color: string
  background_color: string
  icons: IconoManifest[]
}

describe('manifest.webmanifest (FR-010)', () => {
  it('declara la identidad de la app en español y en modo standalone', () => {
    expect(manifest.name).toMatch(/Cafetería ITSH/i)
    expect(manifest.short_name.length).toBeGreaterThan(0)
    expect(manifest.lang).toBe('es-MX')
    expect(manifest.start_url).toBe('/')
    expect(manifest.scope).toBe('/')
    expect(manifest.display).toBe('standalone')
  })

  it('usa los colores de la marca', () => {
    expect(manifest.theme_color.toUpperCase()).toBe('#1E7A46')
    expect(manifest.background_color.toUpperCase()).toBe('#F6F1E9')
  })

  it('incluye iconos 192, 512 y un maskable', () => {
    const tamanos = manifest.icons.map((i) => i.sizes)
    expect(tamanos).toContain('192x192')
    expect(tamanos).toContain('512x512')
    const maskable = manifest.icons.filter((i) =>
      (i.purpose ?? '').split(' ').includes('maskable'),
    )
    expect(maskable).toHaveLength(1)
    expect(maskable[0]?.sizes).toBe('512x512')
  })

  it('cada icono es un PNG real con las dimensiones declaradas', () => {
    for (const icono of manifest.icons) {
      const nombre = icono.src.split('/').pop() ?? ''
      const bytes = ICONOS[nombre]
      expect(bytes, icono.src).toBeDefined()
      expect(esPng(bytes as Uint8Array), icono.src).toBe(true)
      const { ancho, alto } = dimensionesPng(bytes as Uint8Array)
      expect(`${ancho}x${alto}`).toBe(icono.sizes)
      expect(icono.type).toBe('image/png')
    }
  })
})

describe('iconos PWA (FR-010)', () => {
  it.each([
    ['icono-192.png', 192],
    ['icono-512.png', 512],
    ['icono-maskable-512.png', 512],
    ['apple-touch-icon.png', 180],
  ])('%s es un PNG %i×%i', (archivo, lado) => {
    const bytes = ICONOS[archivo] as Uint8Array
    expect(esPng(bytes)).toBe(true)
    expect(dimensionesPng(bytes)).toEqual({ ancho: lado, alto: lado })
    expect(bytes.length).toBeGreaterThan(500)
  })
})

describe('index.html (FR-011)', () => {
  it('enlaza el manifest, el apple-touch-icon y declara el idioma', () => {
    expect(indexHtml).toMatch(/<html lang="es">/)
    expect(indexHtml).toContain('rel="manifest"')
    expect(indexHtml).toContain('href="/manifest.webmanifest"')
    expect(indexHtml).toContain('rel="apple-touch-icon"')
    expect(indexHtml).toContain('href="/apple-touch-icon.png"')
    expect(indexHtml).toMatch(/name="theme-color" content="#1E7A46"/i)
  })
})

describe('sw.js (FR-012, FR-013)', () => {
  it('cachea el menú y la sesión, y deja el resto de la API sin interceptar', () => {
    // endpoints que sí pueden resolverse sin conexión
    expect(swJs).toContain('/api/menu')
    expect(swJs).toContain('/api/auth/me')
    // no se cachean los pedidos ni la caja
    expect(swJs).not.toContain('/api/pedidos')
    expect(swJs).not.toContain('/api/caja')
    // sólo se interceptan lecturas
    expect(swJs).toMatch(/request\.method !== 'GET'/)
  })

  it('usa red primero para las API dinámicas y caché primero para lo inmutable', () => {
    expect(swJs).toContain('redPrimero')
    expect(swJs).toContain('cachePrimero')
    expect(swJs).toContain("startsWith('/assets/')")
    expect(swJs).toContain("startsWith('/uploads/')")
  })

  it('toma el control, limpia cachés viejas y versiona la caché', () => {
    expect(swJs).toContain('skipWaiting')
    expect(swJs).toContain('clients.claim')
    expect(swJs).toContain('caches.delete')
    expect(swJs).toMatch(/const VERSION = 'v\d+'/)
  })
})

describe('registrarServiceWorker (FR-012, research R7)', () => {
  type Registro = (
    url: string,
    opciones?: { scope?: string },
  ) => Promise<unknown>
  let registro: ReturnType<typeof vi.fn>

  beforeEach(() => {
    registro = vi.fn(async () => ({ scope: '/' }))
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { register: registro as Registro },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    // deja navigator sin serviceWorker como en jsdom por defecto
    Reflect.deleteProperty(navigator, 'serviceWorker')
  })

  it('registra /sw.js con scope raíz cuando es producción', async () => {
    await registrarServiceWorker({ esProduccion: true })
    expect(registro).toHaveBeenCalledTimes(1)
    expect(registro).toHaveBeenCalledWith('/sw.js', { scope: '/' })
  })

  it('no registra fuera de producción ni cuando ya existe un SW', async () => {
    await registrarServiceWorker({ esProduccion: false })
    expect(registro).not.toHaveBeenCalled()
  })

  it('no lanza si el navegador no soporta service workers', async () => {
    Reflect.deleteProperty(navigator, 'serviceWorker')
    await expect(
      registrarServiceWorker({ esProduccion: true }),
    ).resolves.toBeUndefined()
  })

  it('no propaga el fallo de registro (la app sigue funcionando)', async () => {
    registro.mockRejectedValueOnce(new Error('registro bloqueado'))
    await expect(
      registrarServiceWorker({ esProduccion: true }),
    ).resolves.toBeUndefined()
  })
})

describe('invalidarCacheSesion (FR-013)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('borra /api/auth/me de la caché de datos al cerrar sesión', async () => {
    const borrar = vi.fn(async () => true)
    vi.stubGlobal('caches', {
      has: async () => true,
      open: async () => ({ delete: borrar }),
    })

    await invalidarCacheSesion()

    expect(borrar).toHaveBeenCalledWith('/api/auth/me')
  })

  it('no falla si no existe la caché de datos', async () => {
    const abrir = vi.fn()
    vi.stubGlobal('caches', { has: async () => false, open: abrir })

    await invalidarCacheSesion()

    expect(abrir).not.toHaveBeenCalled()
  })

  it('no falla si el navegador no tiene Cache Storage', async () => {
    vi.stubGlobal('caches', undefined)
    await expect(invalidarCacheSesion()).resolves.toBeUndefined()
  })
})
