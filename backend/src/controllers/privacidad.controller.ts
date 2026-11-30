import type { Request, Response } from 'express';
import { ApiError } from '../middleware/error.js';
import {
  listarConsentimientos,
  politicaVigente,
} from '../services/privacidad.service.js';

/**
 * `GET /api/privacidad/vigente` — política vigente (público, FR-001).
 * Sin ninguna publicada responde 404 con mensaje claro (research R4).
 */
export async function vigente(_req: Request, res: Response): Promise<void> {
  const politica = await politicaVigente();
  if (!politica) {
    throw new ApiError(
      404,
      'no_encontrado',
      'No hay un aviso de privacidad publicado. Intenta más tarde.',
    );
  }
  res.json(politica);
}

/**
 * `GET /api/admin/consentimientos` — listado de aceptaciones (FR-005).
 * La protección por rol vive en el router (research R5).
 */
export async function consentimientos(
  _req: Request,
  res: Response,
): Promise<void> {
  res.json(await listarConsentimientos());
}
