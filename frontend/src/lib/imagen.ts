/**
 * Compresión de imágenes de platillos en el navegador (spec 015, FR-007,
 * research R8): sin librerías, sólo `<canvas>`. La foto del celular llega de
 * 3–8 MB; aquí se reduce a 1024 px de lado máximo y se exporta en WebP
 * (con respaldo a JPEG) para que la data URL que viaja en el JSON quepa
 * cómoda en el límite de 1 MB del body-parser.
 */

/** Tipos que el servidor acepta por firma mágica (research R4). */
const TIPOS_ACEPTADOS = ['image/jpeg', 'image/png', 'image/webp'] as const

/** Peso original máximo del archivo elegido (antes de comprimir). */
export const LIMITE_ARCHIVO_BYTES = 5 * 1024 * 1024

/** Lado máximo de la imagen comprimida. */
const LADO_MAXIMO = 1024

/** Calidad del WebP/JPEG de salida (0–1). */
const CALIDAD = 0.8

/** Error con mensaje listo para mostrar al usuario (ya en español). */
export class ErrorImagen extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ErrorImagen'
  }
}

/**
 * Valida el archivo elegido antes de tocar el canvas: tipo y peso.
 * Lanza `ErrorImagen` con el mensaje a mostrar en el formulario.
 */
export function validarArchivoImagen(file: File): void {
  if (!TIPOS_ACEPTADOS.includes(file.type as (typeof TIPOS_ACEPTADOS)[number])) {
    throw new ErrorImagen('La imagen debe ser JPG, PNG o WebP.')
  }
  if (file.size > LIMITE_ARCHIVO_BYTES) {
    throw new ErrorImagen(
      'La imagen pesa más de 5 MB; elige una más ligera.',
    )
  }
}

/**
 * Comprime la imagen y devuelve el data URL listo para el campo `imagen`
 * del JSON (research R8). Si el navegador no emite WebP (Safari antiguo)
 * reintenta con JPEG.
 */
export async function comprimirImagen(file: File): Promise<string> {
  validarArchivoImagen(file)

  let imagen: HTMLImageElement
  try {
    imagen = await cargarImagen(file)
  } catch {
    throw new ErrorImagen('No se pudo leer la imagen; elige otro archivo.')
  }

  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.naturalWidth, imagen.naturalHeight))
  const ancho = Math.max(1, Math.round(imagen.naturalWidth * escala))
  const alto = Math.max(1, Math.round(imagen.naturalHeight * escala))

  const lienzo = document.createElement('canvas')
  lienzo.width = ancho
  lienzo.height = alto
  const contexto = lienzo.getContext('2d')
  if (!contexto) {
    throw new ErrorImagen('Tu navegador no permite comprimir la imagen.')
  }
  contexto.drawImage(imagen, 0, 0, ancho, alto)

  const webp = lienzo.toDataURL('image/webp', CALIDAD)
  if (webp.startsWith('data:image/webp')) return webp

  const jpeg = lienzo.toDataURL('image/jpeg', CALIDAD)
  if (jpeg.startsWith('data:image/jpeg')) return jpeg

  throw new ErrorImagen('No se pudo comprimir la imagen; elige otro archivo.')
}

/** Decodifica el archivo a un `<img>` para poder dibujarlo en el canvas. */
function cargarImagen(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('imagen ilegible'))
    }
    img.src = url
  })
}

/** Crea una URL para la vista previa; el caller debe revocarla al desmontar. */
export function urlVistaPrevia(file: File): string {
  return URL.createObjectURL(file)
}
