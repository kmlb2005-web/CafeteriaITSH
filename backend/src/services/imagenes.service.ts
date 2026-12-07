import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { ApiError } from '../middleware/error.js';
import { RUTA_UPLOADS, SUBCARPETA_PLATILLOS } from '../config/uploads.js';

/**
 * Subida de imágenes de platillos sin dependencias nuevas (spec 015,
 * research R1/R4): la imagen llega como data URL base64 dentro del JSON,
 * se valida por firma mágica (nunca por el MIME declarado) y se escribe en
 * `uploads/platillos/<uuid>.<ext>` con nombre generado por el servidor.
 */

/** Límite del archivo decodificado (FR-004). */
export const LIMITE_IMAGEN_BYTES = 700 * 1024;

/** Data URL aceptados: `data:image/(jpeg|png|webp);base64,...`. */
const RE_DATA_URL = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

const FIRMA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const FIRMA_JPEG = Buffer.from([0xff, 0xd8, 0xff]);

/** Extensión derivada de la firma real del archivo (research R4). */
function extensionPorFirma(buf: Buffer): string | null {
  if (buf.length >= FIRMA_PNG.length && buf.subarray(0, 8).equals(FIRMA_PNG)) {
    return '.png';
  }
  if (buf.length >= 3 && buf.subarray(0, 3).equals(FIRMA_JPEG)) {
    return '.jpg';
  }
  if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return '.webp';
  }
  return null;
}

function rechazarImagen(): ApiError {
  return new ApiError(
    400,
    'imagen_invalida',
    'La imagen debe ser JPG, PNG o WebP.',
  );
}

/**
 * Valida un data URL, lo decodifica y escribe el archivo.
 * Devuelve la ruta pública (`/uploads/platillos/<uuid>.<ext>`).
 * Ante cualquier dato inválido lanza `ApiError` sin escribir nada (FR-003).
 */
export async function guardarImagen(dataUrl: string): Promise<string> {
  const coincidencia = RE_DATA_URL.exec(dataUrl);
  if (!coincidencia) throw rechazarImagen();

  let binario: Buffer;
  try {
    binario = Buffer.from(coincidencia[2] ?? '', 'base64');
  } catch {
    throw rechazarImagen();
  }
  if (binario.length === 0) throw rechazarImagen();

  const extension = extensionPorFirma(binario);
  if (!extension) throw rechazarImagen();

  if (binario.length > LIMITE_IMAGEN_BYTES) {
    throw new ApiError(
      413,
      'payload_grande',
      'La imagen es demasiado grande; usa una de menos de 700 KB.',
    );
  }

  const nombre = `${randomUUID()}${extension}`;
  const destino = path.join(RUTA_UPLOADS, SUBCARPETA_PLATILLOS, nombre);
  await fs.writeFile(destino, binario);
  return `/uploads/${SUBCARPETA_PLATILLOS}/${nombre}`;
}

/**
 * Borra el archivo de una ruta `/uploads/...` (best effort): un archivo ya
 * ausente no debe romper la operación del usuario (research R2).
 * Rutas ajenas a `/uploads/platillos/` se ignoran por seguridad.
 */
export async function borrarImagen(ruta: string | null): Promise<void> {
  if (!ruta) return;
  const prefijo = `/uploads/${SUBCARPETA_PLATILLOS}/`;
  if (!ruta.startsWith(prefijo)) return;
  // `basename` descarta cualquier intento de traversal en la ruta guardada.
  const nombre = path.basename(ruta);
  if (!nombre) return;
  try {
    await fs.unlink(path.join(RUTA_UPLOADS, SUBCARPETA_PLATILLOS, nombre));
  } catch {
    // ENOENT u otro error de disco: la columna ya quedó consistente.
  }
}
