import { Router } from 'express';
import { consentimientos, vigente } from '../controllers/privacidad.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';

/** Versión vigente del aviso: accesible sin sesión (FR-001). */
export const privacidadRoutes = Router();

privacidadRoutes.get('/vigente', asyncHandler(vigente));

/** Bitácora de consentimientos: exclusiva del administrador (FR-005). */
export const consentimientosRoutes = Router();

consentimientosRoutes.use(requireAuth, requireRole('administrador'));

consentimientosRoutes.get('/', asyncHandler(consentimientos));
