#!/usr/bin/env node
/**
 * Genera los iconos PWA del proyecto SIN dependencias nuevas (spec 015,
 * research R6): rasteriza formas primitivas con funciones de distancia
 * firmadas (SDF) y escribe el PNG con `node:zlib` (deflate + CRC32).
 *
 * Uso:  node scripts/generar-iconos-pwa.mjs
 * Salida (commiteada, no se genera en build):
 *   public/icono-192.png          icono normal 192×192
 *   public/icono-512.png          icono normal 512×512
 *   public/icono-maskable-512.png maskable 512×512 (zona segura 20 %)
 *   public/apple-touch-icon.png   iOS 180×180 (fondo opaco completo)
 *
 * Diseño: cuadrado redondeado verde #1E7A46 con taza de café blanca
 * (asa a la derecha, tres líneas de vapor).
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const DIR_SALIDA = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../public',
)

/** Verde de marca (theme-color del manifest). */
const VERDE = [0x1e, 0x7a, 0x46, 255]
/** Blanco de la taza. */
const BLANCO = [255, 255, 255, 255]

/** Muestras por lado en cada eje (supersampling 4× = 16 muestras/píxel). */
const SUPERSAMPLE = 4

// ---------------------------------------------------------------------------
// Funciones de distancia firmadas (negativo dentro de la forma)
// ---------------------------------------------------------------------------

/** Rectángulo redondeado centrado en (cx, cy). */
function sdRoundRect(x, y, cx, cy, hw, hh, r) {
  const qx = Math.abs(x - cx) - (hw - r)
  const qy = Math.abs(y - cy) - (hh - r)
  return (
    Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
    Math.min(Math.max(qx, qy), 0) -
    r
  )
}

/** Cápsula entre A y B con radio r (líneas de vapor, asa). */
function sdCapsule(x, y, ax, ay, bx, by, r) {
  const pax = x - ax
  const pay = y - ay
  const bax = bx - ax
  const bay = by - ay
  const denom = bax * bax + bay * bay || 1
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / denom))
  return Math.hypot(pax - bax * h, pay - bay * h) - r
}

/** Anillo (círculo con agujero): |distancia al centro| − radio. */
function sdRing(x, y, cx, cy, radio, grosor) {
  return Math.abs(Math.hypot(x - cx, y - cy) - radio) - grosor
}

// ---------------------------------------------------------------------------
// Composición de la escena (coordenadas normalizadas −1..1)
// ---------------------------------------------------------------------------

/**
 * Distancia a la taza + vapor (blanco), en coordenadas −1..1.
 * La taza va centrada-baja; el vapor, arriba.
 */
function sdTaza(x, y) {
  // Cuerpo: rectángulo redondeado ligeramente más ancho arriba no es
  // posible con un solo SDF, así que se usa uno simple y limpio.
  const cuerpo = sdRoundRect(x, y, 0, 0.18, 0.52, 0.42, 0.1)
  // Asa: anillo a la derecha, con el agujero bien visible fuera del cuerpo.
  const asa = sdRing(x, y, 0.66, 0.16, 0.25, 0.06)
  // Vapor: tres cápsulas verticales con ligeras curvas (segmentos).
  const vapor1 = sdCapsule(x, y, -0.3, -0.4, -0.36, -0.72, 0.055)
  const vapor2 = sdCapsule(x, y, 0, -0.4, 0, -0.8, 0.055)
  const vapor3 = sdCapsule(x, y, 0.3, -0.4, 0.36, -0.72, 0.055)
  return Math.min(cuerpo, asa, vapor1, vapor2, vapor3)
}

/**
 * Distancia al fondo (verde). `radioEsquina` 0 = cuadrado completo
 * (maskable / apple-touch), >0 = cuadrado redondeado (icono normal).
 */
function sdFondo(x, y, radioEsquina) {
  if (radioEsquina <= 0) {
    // Cuadrado lleno: máxima distancia al borde.
    return -Math.max(Math.abs(x), Math.abs(y))
  }
  return sdRoundRect(x, y, 0, 0, 1, 1, radioEsquina)
}

// ---------------------------------------------------------------------------
// Rasterizador con supersampling
// ---------------------------------------------------------------------------

/** Cobertura antialias de una SDF dentro de un píxel (0–1). */
function cobertura(dist, tamanoPíxel) {
  return Math.max(0, Math.min(1, 0.5 - dist / tamanoPíxel))
}

/**
 * Rasteriza la escena a un buffer RGBA.
 *
 * @param {number} lado        Lado del icono en píxeles.
 * @param {object} opciones
 * @param {number} opciones.radioEsquina  Esquina del fondo (0 = lleno).
 * @param {number} opciones.escalaTaza    Escala de la taza (zona segura).
 */
function rasterizar(lado, { radioEsquina, escalaTaza }) {
  const datos = Buffer.alloc(lado * lado * 4)
  // Tamaño de píxel en unidades normalizadas (el icono abarca −1..1 = 2).
  const tamPíxel = 2 / lado
  const paso = tamPíxel / SUPERSAMPLE
  const muestras = SUPERSAMPLE * SUPERSAMPLE

  for (let py = 0; py < lado; py++) {
    for (let px = 0; px < lado; px++) {
      let sumaTaza = 0
      let sumaFondo = 0

      for (let sy = 0; sy < SUPERSAMPLE; sy++) {
        for (let sx = 0; sx < SUPERSAMPLE; sx++) {
          // Centro de la muestra dentro del píxel, en unidades −1..1
          const x = -1 + (px + (sx + 0.5) / SUPERSAMPLE) * tamPíxel
          const y = -1 + (py + (sy + 0.5) / SUPERSAMPLE) * tamPíxel

          // La taza se escala alrededor del origen para la zona segura.
          const dTaza = sdTaza(x / escalaTaza, y / escalaTaza) * escalaTaza
          const dFondo = sdFondo(x, y, radioEsquina)

          sumaTaza += cobertura(dTaza, tamPíxel)
          sumaFondo += cobertura(dFondo, tamPíxel)
        }
      }

      const covTaza = sumaTaza / muestras
      const covFondo = sumaFondo / muestras

      // Composición: fondo debajo, taza encima.
      const alfa = Math.max(covFondo, covTaza)
      const mezclaTaza = alfa > 0 ? covTaza / alfa : 0
      const i = (py * lado + px) * 4
      for (let c = 0; c < 4; c++) {
        const fondo = VERDE[c] / 255
        const taza = BLANCO[c] / 255
        const valor = fondo * (1 - mezclaTaza) + taza * mezclaTaza
        datos[i + c] = Math.round(valor * 255)
      }
      // El alfa se calcula aparte porque VERDE[3] y BLANCO[3] son 255.
      datos[i + 3] = Math.round(alfa * 255)
    }
  }

  return datos
}

// ---------------------------------------------------------------------------
// Encoder PNG (RGBA de 8 bits, sin dependencias)
// ---------------------------------------------------------------------------

function chunk(tipo, cuerpo) {
  const largo = Buffer.alloc(4)
  largo.writeUInt32BE(cuerpo.length, 0)
  const tipoBuf = Buffer.from(tipo, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(zlib.crc32(Buffer.concat([tipoBuf, cuerpo])) >>> 0, 0)
  return Buffer.concat([largo, tipoBuf, cuerpo, crc])
}

function aPng(lado, datos) {
  const firma = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(lado, 0)
  ihdr.writeUInt32BE(lado, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type: RGBA
  ihdr[10] = 0 // compresión deflate
  ihdr[11] = 0 // filtro adaptativo
  ihdr[12] = 0 // sin entrelazado

  // Cada fila lleva un byte de filtro (0 = None) delante de sus píxeles.
  const bruto = Buffer.alloc(lado * (lado * 4 + 1))
  for (let f = 0; f < lado; f++) {
    bruto[f * (lado * 4 + 1)] = 0
    datos.copy(bruto, f * (lado * 4 + 1) + 1, f * lado * 4, (f + 1) * lado * 4)
  }

  const idat = zlib.deflateSync(bruto, { level: 9 })

  return Buffer.concat([
    firma,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// ---------------------------------------------------------------------------
// Generación
// ---------------------------------------------------------------------------

const ICONOS = [
  // Icono normal: esquina redondeada, taza a tamaño completo.
  { archivo: 'icono-192.png', lado: 192, radioEsquina: 0.22, escalaTaza: 1 },
  { archivo: 'icono-512.png', lado: 512, radioEsquina: 0.22, escalaTaza: 1 },
  // Maskable: fondo lleno y taza a 80 % (zona segura del 20 %).
  {
    archivo: 'icono-maskable-512.png',
    lado: 512,
    radioEsquina: 0,
    escalaTaza: 0.8,
  },
  // iOS ignora la transparencia: fondo opaco completo, taza un poco menor.
  {
    archivo: 'apple-touch-icon.png',
    lado: 180,
    radioEsquina: 0,
    escalaTaza: 0.85,
  },
]

fs.mkdirSync(DIR_SALIDA, { recursive: true })

for (const { archivo, lado, radioEsquina, escalaTaza } of ICONOS) {
  const datos = rasterizar(lado, { radioEsquina, escalaTaza })
  const png = aPng(lado, datos)
  const destino = path.join(DIR_SALIDA, archivo)
  fs.writeFileSync(destino, png)
  console.log(`✓ ${archivo} (${lado}×${lado}, ${png.length} bytes)`)
}

console.log('Iconos PWA generados en public/.')
