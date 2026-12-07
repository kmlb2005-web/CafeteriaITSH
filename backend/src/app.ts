import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { env } from './config/env.js';
import { RUTA_UPLOADS } from './config/uploads.js';
import { errorHandler, notFound } from './middleware/error.js';
import { authRoutes } from './routes/auth.routes.js';
import { usuariosRoutes } from './routes/usuarios.routes.js';
import { adminMenuRoutes } from './routes/admin-menu.routes.js';
import { menuRoutes } from './routes/menu.routes.js';
import { pedidosRoutes } from './routes/pedidos.routes.js';
import { cajaRoutes } from './routes/caja.routes.js';
import { cocinaRoutes } from './routes/cocina.routes.js';
import {
  consentimientosRoutes,
  privacidadRoutes,
} from './routes/privacidad.routes.js';

/**
 * Carpeta con el build del frontend que el backend sirve como SPA (FR-026):
 * un solo origen ⇒ la cookie de sesión funciona sin CORS.
 * Orden de búsqueda: FRONTEND_DIST (env) y luego las rutas típicas del repo.
 * Devuelve null si aún no hay build (desarrollo local con Vite aparte).
 */
function resolverFrontendDist(): string | null {
  const candidatos = [
    env.FRONTEND_DIST,
    path.resolve(process.cwd(), '../frontend/dist'),
    path.resolve(process.cwd(), 'frontend/dist'),
  ].filter((ruta): ruta is string => Boolean(ruta));

  for (const candidato of candidatos) {
    const ruta = path.resolve(candidato);
    if (fs.existsSync(path.join(ruta, 'index.html'))) return ruta;
  }
  return null;
}

export function crearApp(opciones: { frontendDist?: string | null } = {}): express.Express {
  const app = express();

  // Detrás del proxy HTTPS del hosting (Render): confía en X-Forwarded-* para
  // conocer el esquema real de la petición (reglas §13, cookies Secure).
  if (env.NODE_ENV === 'production') app.set('trust proxy', 1);

  // Imágenes de platillos (spec 015, research R3): sólo la ruta de catálogo
  // admite payloads grandes (hasta 1 MB) para las data URLs; el resto de la
  // API conserva el límite global de 100 kB. Va antes del parser global para
  // que body-parser no intente leer el cuerpo con el límite chico.
  app.use('/api/admin/platillos', express.json({ limit: '1mb' }));

  app.use(express.json({ limit: '100kb' }));

  // Salud del servicio (usado por el quickstart y el despliegue)
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', servicio: 'cafeteria-api' });
  });

  // Las rutas se montan por módulo (T019: auth, T025: usuarios, Sprint 2: menú,
  // Sprint 3: pedidos, Sprint 4: caja y cocina, módulo de aviso de privacidad)
  app.use('/api/auth', authRoutes);
  app.use('/api/usuarios', usuariosRoutes);
  app.use('/api/admin/consentimientos', consentimientosRoutes);
  app.use('/api/admin', adminMenuRoutes);
  app.use('/api/privacidad', privacidadRoutes);
  app.use('/api/menu', menuRoutes);
  app.use('/api/pedidos', pedidosRoutes);
  app.use('/api/caja', cajaRoutes);
  app.use('/api/cocina', cocinaRoutes);

  // Archivos de platillos subidos por el admin (spec 015, FR-005): se monta
  // antes del bloque SPA para existir también sin build del frontend (sólo
  // API). El nombre es UUID por archivo, así que se puede cachear.
  app.use(
    '/uploads',
    express.static(RUTA_UPLOADS, {
      index: false,
      maxAge: '1d',
      setHeaders: (res, ruta) => {
        if (ruta.endsWith('.png') || ruta.endsWith('.jpg') || ruta.endsWith('.webp')) {
          res.setHeader('Cache-Control', 'public, max-age=86400');
        }
      },
    }),
  );

  // SPA estática (FR-026): UI y API comparten origen, así la cookie httpOnly
  // viaja sin CORS. Solo si ya existe el build de frontend; en desarrollo la
  // UI corre en Vite (5173) y la API responde aquí sola.
  const dist =
    opciones.frontendDist === undefined
      ? resolverFrontendDist()
      : opciones.frontendDist;
  if (dist) {
    app.use(express.static(dist, { index: 'index.html' }));
    // Fallback: rutas de React Router (p. ej. /caja) devuelven index.html.
    // No entra: /api/* (el notFound de abajo responde JSON), verbos distintos
    // de GET/HEAD y pedidos con extensión (un asset faltante debe dar 404,
    // no HTML que el navegador intentaría parsear como JS/CSS).
    app.use((req, res, next) => {
      const segmento = req.path.split('/').pop() ?? '';
      if (
        (req.method !== 'GET' && req.method !== 'HEAD') ||
        req.path === '/api' ||
        req.path.startsWith('/api/') ||
        segmento.includes('.')
      ) {
        next();
        return;
      }
      res.sendFile(path.join(dist, 'index.html'), (err) => {
        if (err) next(err);
      });
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
