import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { query } from '../db/pool.js';

/**
 * Módulo de aviso de privacidad (specs/014-aviso-privacidad).
 * Las políticas son un catálogo versionado de sólo-insert: la "vigente" es la
 * de número más alto (research R1) y un consentimiento nunca se modifica.
 */

export interface PoliticaVigente {
  id: number;
  version: number;
  titulo: string;
  contenido: string;
  vigente_desde: Date;
}

interface PoliticaRow extends RowDataPacket {
  id: number;
  version: number;
  titulo: string;
  contenido: string;
  vigente_desde: Date;
}

export interface ConsentimientoAdmin {
  usuario_id: number;
  nombre: string;
  correo: string;
  version: number;
  origen: string;
  aceptado_en: Date;
}

interface ConsentimientoRow extends RowDataPacket {
  usuario_id: number;
  nombre: string;
  correo: string;
  version: number;
  origen: string;
  aceptado_en: Date;
}

const SQL_VIGENTE = `
  SELECT id, version, titulo, contenido, vigente_desde
  FROM politica_privacidad
  ORDER BY version DESC
  LIMIT 1
`;

/** Política vigente; `null` cuando todavía no hay ninguna publicada (R4). */
export async function politicaVigente(): Promise<PoliticaVigente | null> {
  const rows = await query<PoliticaRow>(SQL_VIGENTE);
  return rows[0] ?? null;
}

/** Variante sobre una conexión abierta: se usa dentro de la transacción del registro. */
export async function politicaVigenteEn(
  conexion: PoolConnection,
): Promise<PoliticaVigente | null> {
  const [rows] = (await conexion.query(SQL_VIGENTE)) as [PoliticaRow[], unknown];
  return rows[0] ?? null;
}

/**
 * Registra la aceptación del usuario sobre la política indicada. Se ejecuta
 * dentro de la transacción del registro para que cuenta y consentimiento
 * persistan juntos o no persista ninguno (FR-003, research R2).
 */
export async function insertarConsentimiento(
  conexion: PoolConnection,
  usuarioId: number,
  politicaId: number,
): Promise<void> {
  await conexion.execute(
    `INSERT INTO consentimiento_privacidad (usuario_id, politica_id, origen)
     VALUES (?, ?, 'registro')`,
    [usuarioId, politicaId],
  );
}

/** Listado para el administrador: quién aceptó qué versión y cuándo (FR-005). */
export async function listarConsentimientos(): Promise<
  ConsentimientoAdmin[]
> {
  const rows = await query<ConsentimientoRow>(
    `SELECT c.usuario_id, u.nombre, u.correo, p.version, c.origen, c.aceptado_en
     FROM consentimiento_privacidad c
     JOIN politica_privacidad p ON p.id = c.politica_id
     JOIN usuario u ON u.id = c.usuario_id
     ORDER BY c.aceptado_en DESC, c.id DESC`,
  );
  return rows;
}


