import type { RowDataPacket } from 'mysql2/promise';
import { execute, query } from '../db/pool.js';
import { ApiError } from '../middleware/error.js';
import type { Platillo } from '../types/domain.js';
import { borrarImagen, guardarImagen } from './imagenes.service.js';

interface PlatilloRow extends RowDataPacket {
  id: number;
  nombre: string;
  categoria: string | null;
  descripcion: string | null;
  imagen: string | null;
  activo: number | boolean;
}

const SELECT_PLATILLO =
  'SELECT id, nombre, categoria, descripcion, imagen, activo FROM platillo';

function aPublico(row: PlatilloRow): Platillo {
  return {
    id: row.id,
    nombre: row.nombre,
    categoria: row.categoria,
    descripcion: row.descripcion,
    imagen: row.imagen,
    activo: Boolean(row.activo),
  };
}

/** Lee la ruta de imagen actual (para reemplazo/baja consistentes, spec 015). */
async function imagenActual(id: number): Promise<string | null> {
  const rows = await query<RowDataPacket>(
    'SELECT imagen FROM platillo WHERE id = ?',
    [id],
  );
  return (rows[0]?.imagen as string | null | undefined) ?? null;
}

/** Catálogo completo para el admin (FR-006). */
export async function listarPlatillos(): Promise<Platillo[]> {
  const rows = await query<PlatilloRow>(
    `${SELECT_PLATILLO} ORDER BY activo DESC, nombre`,
  );
  return rows.map(aPublico);
}

/** Crea un platillo del catálogo (nombre único), con imagen opcional (FR-001). */
export async function crearPlatillo(datos: {
  nombre: string;
  categoria?: string;
  descripcion?: string;
  imagen?: string;
}): Promise<Platillo> {
  // Se escribe el archivo antes del INSERT: si el nombre está duplicado
  // (409) se borra de nuevo para no dejar un huérfano en disco.
  const rutaImagen = datos.imagen ? await guardarImagen(datos.imagen) : null;

  let id: number;
  try {
    const result = await execute(
      'INSERT INTO platillo (nombre, categoria, descripcion, imagen) VALUES (?, ?, ?, ?)',
      [datos.nombre, datos.categoria ?? null, datos.descripcion ?? null, rutaImagen],
    );
    id = result.insertId;
  } catch (err) {
    await borrarImagen(rutaImagen);
    if ((err as { code?: string }).code === 'ER_DUP_ENTRY') {
      throw new ApiError(
        409,
        'duplicado',
        'Ya existe un platillo con ese nombre.',
      );
    }
    throw err;
  }

  const rows = await query<PlatilloRow>(`${SELECT_PLATILLO} WHERE id = ?`, [id]);
  const row = rows[0];
  if (!row) throw new ApiError(500, 'interno', 'No se pudo crear el platillo.');
  return aPublico(row);
}

/** Edita campos del catálogo y activa/desactiva platillos (baja lógica R4). */
export async function editarPlatillo(
  id: number,
  datos: {
    nombre?: string;
    categoria?: string;
    descripcion?: string;
    imagen?: string | null;
    activo?: boolean;
  },
): Promise<Platillo> {
  const campos: string[] = [];
  const params: unknown[] = [];

  // La imagen necesita un manejo especial: archivo nuevo en disco y sólo
  // entonces el valor en la columna (reemplazar borra el anterior; `null`
  // borra columna y archivo) — FR-002, research R2.
  let rutaImagen: string | null = null;
  let tocaImagen = false;
  if (datos.imagen !== undefined) {
    tocaImagen = true;
    if (datos.imagen !== null) {
      rutaImagen = await guardarImagen(datos.imagen);
    }
    campos.push('imagen = ?');
    params.push(rutaImagen);
  }

  if (datos.nombre !== undefined) {
    campos.push('nombre = ?');
    params.push(datos.nombre);
  }
  if (datos.categoria !== undefined) {
    campos.push('categoria = ?');
    params.push(datos.categoria || null);
  }
  if (datos.descripcion !== undefined) {
    campos.push('descripcion = ?');
    params.push(datos.descripcion || null);
  }
  if (datos.activo !== undefined) {
    campos.push('activo = ?');
    params.push(datos.activo);
  }

  const anterior = tocaImagen ? await imagenActual(id) : null;

  if (campos.length > 0) {
    try {
      const result = await execute(
        `UPDATE platillo SET ${campos.join(', ')} WHERE id = ?`,
        [...params, id],
      );
      if (result.affectedRows === 0) {
        // Platillo inexistente: no dejar el archivo recién escrito (FR-002).
        await borrarImagen(rutaImagen);
        throw new ApiError(404, 'no_encontrado', 'Platillo no encontrado.');
      }
    } catch (err) {
      await borrarImagen(rutaImagen);
      if (err instanceof ApiError) throw err;
      if ((err as { code?: string }).code === 'ER_DUP_ENTRY') {
        throw new ApiError(
          409,
          'duplicado',
          'Ya existe un platillo con ese nombre.',
        );
      }
      throw err;
    }
  }

  // Sólo tras el UPDATE exitoso se retira el archivo anterior (reemplazo o
  // baja): si el UPDATE falló arriba, este borraría el vigente por error.
  if (tocaImagen && rutaImagen !== anterior) {
    await borrarImagen(anterior);
  }

  const rows = await query<PlatilloRow>(`${SELECT_PLATILLO} WHERE id = ?`, [id]);
  const row = rows[0];
  if (!row) throw new ApiError(404, 'no_encontrado', 'Platillo no encontrado.');
  return aPublico(row);
}
