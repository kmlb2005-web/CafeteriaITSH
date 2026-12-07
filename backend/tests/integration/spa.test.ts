import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../src/app.js';

/**
 * Despliegue (FR-026): el backend sirve el build del frontend como SPA para
 * que UI y API compartan origen y la cookie httpOnly funcione sin CORS.
 * Verifica las dos caras del contrato:
 *  - rutas de React Router (p. ej. /caja) devuelven index.html;
 *  - /api/* desconocido sigue devolviendo el sobre JSON de error (reglas §15).
 */

const DIST = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../fixtures/frontend-dist',
);

describe('SPA estática servida por el backend (FR-026)', () => {
  const app = crearApp({ frontendDist: DIST });

  it('sirve index.html en la raíz', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.text).toContain('Cafeteria ITSH (fixture)');
  });

  it('sirve index.html en rutas de React Router (recarga directa)', async () => {
    for (const ruta of ['/caja', '/cocina', '/menu', '/mis-pedidos', '/admin/menu']) {
      const res = await request(app).get(ruta);
      expect(res.status, `ruta ${ruta}`).toBe(200);
      expect(res.text).toContain('<div id="root">');
    }
  });

  it('sirve los assets del build (no el index)', async () => {
    const res = await request(app).get('/assets/index.js');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('javascript');
  });

  it('responde JSON 404 para /api/* desconocido, no el index', async () => {
    const res = await request(app).get('/api/ruta-que-no-existe');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.body).toEqual({
      error: { code: 'not_found', message: 'Recurso no encontrado.' },
    });
  });

  it('un asset inexistente da 404, no index.html (no parsear HTML como JS)', async () => {
    const res = await request(app).get('/assets/que-no-existe.js');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('application/json');
  });

  it('respeta los verbos: POST a ruta SPA no devuelve index', async () => {
    const res = await request(app).post('/caja').send({});
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('application/json');
  });
});

describe('PWA estática: manifest y service worker (spec 015, FR-010/FR-012)', () => {
  const app = crearApp({ frontendDist: DIST });

  it('sirve el manifest con su content-type (no el index)', async () => {
    const res = await request(app).get('/manifest.webmanifest');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('json');
    expect(res.text).toContain('Cafetería ITSH (fixture)');
  });

  it('sirve sw.js como JavaScript en la raíz (scope /)', async () => {
    const res = await request(app).get('/sw.js');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('javascript');
    expect(res.text).toContain('skipWaiting');
  });

  it('un manifest o sw inexistente da 404 JSON, no index.html', async () => {
    for (const ruta of ['/manifest-que-no-existe.webmanifest', '/sw-viejo.js']) {
      const res = await request(app).get(ruta);
      expect(res.status, ruta).toBe(404);
      expect(res.headers['content-type']).toContain('application/json');
    }
  });

  it('las imágenes de platillos responden 404 JSON sin build (FR-005)', async () => {
    const soloApi = crearApp({ frontendDist: null });
    const res = await request(soloApi).get('/uploads/platillos/no-existe.png');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('application/json');
  });
});

describe('sin build de frontend (desarrollo local)', () => {
  const app = crearApp({ frontendDist: null });

  it('la API responde sola y la raíz da 404 JSON', async () => {
    const salud = await request(app).get('/api/health');
    expect(salud.status).toBe(200);
    expect(salud.body).toMatchObject({ status: 'ok' });

    const res = await request(app).get('/');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('application/json');
  });
});
