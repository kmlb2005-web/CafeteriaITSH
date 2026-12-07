import fs from 'node:fs';
import path from 'node:path';

/**
 * Carpeta con las imágenes subidas por el administrador (spec 015,
 * research R2). Los archivos NO se versionan: quedan en `backend/uploads/`
 * (ignorado por git) y se sirven con `express.static` en `/uploads`.
 *
 * Se crea al importar el módulo: un despliegue limpio no debe fallar por
 * ausencia de la carpeta (FR-017).
 */
export const RUTA_UPLOADS = path.resolve(process.cwd(), 'uploads');

/** Subcarpeta de las fotos de platillos (relativa a `RUTA_UPLOADS`). */
export const SUBCARPETA_PLATILLOS = 'platillos';

fs.mkdirSync(path.join(RUTA_UPLOADS, SUBCARPETA_PLATILLOS), {
  recursive: true,
});
