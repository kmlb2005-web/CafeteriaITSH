import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { crearApp } from '../../src/app.js';
import { closePool, execute } from '../../src/db/pool.js';
import { env } from '../../src/config/env.js';
import { RUTA_UPLOADS, SUBCARPETA_PLATILLOS } from '../../src/config/uploads.js';

const app = crearApp();
const marca = Date.now();
const NOMBRE_PLATILLO = `test-imagen-${marca}`;
// fecha de prueba apartada para no tocar el menú de hoy
const FECHA = '2099-07-01';

// PNG de 1×1 (70 bytes) — firma real verificada en research R4
const PNG_VALIDO = `data:image/png;base64,${Buffer.from(
  [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(62).fill(0)],
).toString('base64')}`;
// JPEG sólo con la firma FF D8 FF (la validación es por firma mágica)
const JPEG_VALIDO = `data:image/jpeg;base64,${Buffer.from(
  '/9j/4AAQ' + 'A'.repeat(64),
  'base64',
)
  .toString('base64')}`;
// WebP con la firma RIFF....WEBP
const WEBP_VALIDO = `data:image/webp;base64,${Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.alloc(4),
  Buffer.from('WEBP'),
  Buffer.alloc(8),
]).toString('base64')}`;
// HTML con MIME de imagen declarado: la firma mágica lo rechaza (FR-003)
const HTML_FALSO = `data:text/html;base64,${Buffer.from(
  '<script>alert(1)</script>',
).toString('base64')}`;
// PNG válido pero con > 700 KB decodificados (FR-004)
const PNG_GRANDE = `data:image/png;base64,${
  'iVBORw0KGgo' + 'A'.repeat(970_000)
}`;

const DIR_PLATILLOS = path.join(RUTA_UPLOADS, SUBCARPETA_PLATILLOS);

let cookieAdmin = '';
let cookieCajero = '';
let idPlatillo = 0;
/** Archivos creados por esta prueba, borrados en afterAll (research R9). */
const archivosCreados: string[] = [];

async function login(correo: string, password: string): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ correo, password });
  expect(res.status).toBe(200);
  const raw = res.headers['set-cookie'];
  const primera = Array.isArray(raw) ? raw[0] : raw;
  if (!primera) throw new Error('sin cookie');
  return primera.split(';')[0] ?? '';
}

/** Guarda la ruta devuelta por la API para limpiarla después. */
function registrarImagen(ruta: unknown): string {
  if (typeof ruta !== 'string' || !ruta.startsWith('/uploads/')) {
    throw new Error(`ruta de imagen inesperada: ${String(ruta)}`);
  }
  archivosCreados.push(path.basename(ruta));
  return ruta;
}

async function archivosEnDisco(): Promise<string[]> {
  try {
    return (await fs.readdir(DIR_PLATILLOS)).sort();
  } catch {
    return [];
  }
}

beforeAll(async () => {
  cookieAdmin = await login('admin@itsh.mx', env.SEED_ADMIN_PASSWORD);
  cookieCajero = await login('cajero@itsh.mx', env.SEED_CAJERO_PASSWORD);
});

afterAll(async () => {
  await execute('DELETE FROM menu_dia WHERE fecha = ?', [FECHA]);
  await execute('DELETE FROM platillo WHERE nombre LIKE ?', [
    `${NOMBRE_PLATILLO}%`,
  ]);
  for (const archivo of archivosCreados) {
    await fs.unlink(path.join(DIR_PLATILLOS, archivo)).catch(() => undefined);
  }
  await closePool();
});

describe('POST /api/admin/platillos con imagen (FR-001, FR-003)', () => {
  it('crea un platillo con imagen válida: archivo en disco y ruta en BD (201)', async () => {
    const antes = await archivosEnDisco();

    const res = await request(app)
      .post('/api/admin/platillos')
      .set('Cookie', cookieAdmin)
      .send({
        nombre: NOMBRE_PLATILLO,
        categoria: 'Comida',
        descripcion: 'Para pruebas',
        imagen: PNG_VALIDO,
      });

    expect(res.status).toBe(201);
    expect(res.body.imagen).toMatch(/^\/uploads\/platillos\/[0-9a-f-]{36}\.png$/);
    registrarImagen(res.body.imagen);
    idPlatillo = res.body.id as number;

    const despues = await archivosEnDisco();
    expect(despues.length).toBe(antes.length + 1);

    const contenido = await fs.readFile(
      path.join(DIR_PLATILLOS, path.basename(res.body.imagen as string)),
    );
    expect(contenido.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
  });

  it('acepta JPEG y WebP por firma mágica (201)', async () => {
    for (const [indice, imagen] of [JPEG_VALIDO, WEBP_VALIDO].entries()) {
      const res = await request(app)
        .post('/api/admin/platillos')
        .set('Cookie', cookieAdmin)
        .send({ nombre: `${NOMBRE_PLATILLO}-fmt${indice}`, imagen });

      expect(res.status).toBe(201);
      registrarImagen(res.body.imagen);
      expect(res.body.imagen).toMatch(
        new RegExp(`\\.(jpg|webp)$`),
      );
    }
  });

  it('rechaza un archivo cuya firma no es imagen, sin escribir nada (400)', async () => {
    const antes = await archivosEnDisco();

    const res = await request(app)
      .post('/api/admin/platillos')
      .set('Cookie', cookieAdmin)
      .send({ nombre: `${NOMBRE_PLATILLO}-falso`, imagen: HTML_FALSO });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('imagen_invalida');
    expect(res.body.error.message).toBe('La imagen debe ser JPG, PNG o WebP.');
    expect(await archivosEnDisco()).toEqual(antes);
  });

  it('rechaza una imagen de más de 700 KB decodificados (413)', async () => {
    const antes = await archivosEnDisco();

    const res = await request(app)
      .post('/api/admin/platillos')
      .set('Cookie', cookieAdmin)
      .send({ nombre: `${NOMBRE_PLATILLO}-grande`, imagen: PNG_GRANDE });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('payload_grande');
    expect(await archivosEnDisco()).toEqual(antes);
  });

  it('rechaza un body JSON mayor a 1 MB (413 payload_grande)', async () => {
    const res = await request(app)
      .post('/api/admin/platillos')
      .set('Cookie', cookieAdmin)
      .send({
        nombre: NOMBRE_PLATILLO,
        imagen: `data:image/png;base64,${'A'.repeat(1_100_000)}`,
      });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('payload_grande');
  });

  it('niega la subida a un rol distinto de administrador (401/403)', async () => {
    const sinSesion = await request(app)
      .post('/api/admin/platillos')
      .send({ nombre: 'Nadie', imagen: PNG_VALIDO });
    expect(sinSesion.status).toBe(401);

    const cajero = await request(app)
      .post('/api/admin/platillos')
      .set('Cookie', cookieCajero)
      .send({ nombre: 'Nadie', imagen: PNG_VALIDO });
    expect(cajero.status).toBe(403);
  });
});

describe('PATCH /api/admin/platillos/:id — reemplazar y quitar (FR-002)', () => {
  it('reemplazar la imagen borra el archivo anterior', async () => {
    const original = registrarImagen(
      (await request(app)
        .get('/api/admin/platillos')
        .set('Cookie', cookieAdmin)).body.find(
        (p: { id: number }) => p.id === idPlatillo,
      )?.imagen,
    );

    const res = await request(app)
      .patch(`/api/admin/platillos/${idPlatillo}`)
      .set('Cookie', cookieAdmin)
      .send({ imagen: JPEG_VALIDO });

    expect(res.status).toBe(200);
    const nueva = registrarImagen(res.body.imagen);
    expect(nueva).not.toBe(original);

    await expect(
      fs.access(path.join(DIR_PLATILLOS, path.basename(original))),
    ).rejects.toThrow();
    await expect(
      fs.access(path.join(DIR_PLATILLOS, path.basename(nueva))),
    ).resolves.toBeUndefined();
  });

  it('quitar la imagen (null) borra columna y archivo', async () => {
    const res = await request(app)
      .patch(`/api/admin/platillos/${idPlatillo}`)
      .set('Cookie', cookieAdmin)
      .send({ imagen: null });

    expect(res.status).toBe(200);
    expect(res.body.imagen).toBeNull();

    const enBD = await request(app)
      .get('/api/admin/platillos')
      .set('Cookie', cookieAdmin);
    const fila = enBD.body.find((p: { id: number }) => p.id === idPlatillo);
    expect(fila.imagen).toBeNull();
  });

  it('editar otros campos no toca la imagen (imagen ausente)', async () => {
    const conImagen = await request(app)
      .patch(`/api/admin/platillos/${idPlatillo}`)
      .set('Cookie', cookieAdmin)
      .send({ imagen: PNG_VALIDO });
    registrarImagen(conImagen.body.imagen);

    const res = await request(app)
      .patch(`/api/admin/platillos/${idPlatillo}`)
      .set('Cookie', cookieAdmin)
      .send({ descripcion: 'Sin tocar la foto' });

    expect(res.status).toBe(200);
    expect(res.body.imagen).toMatch(/^\/uploads\/platillos\//);
  });

  it('devuelve 404 sin dejar archivo huérfano', async () => {
    const antes = await archivosEnDisco();

    const res = await request(app)
      .patch('/api/admin/platillos/99999999')
      .set('Cookie', cookieAdmin)
      .send({ imagen: PNG_VALIDO });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('no_encontrado');
    expect(await archivosEnDisco()).toEqual(antes);
  });
});

describe('GET /api/menu y /uploads — lectura pública (FR-005, FR-006)', () => {
  it('el menú del día incluye la imagen del platillo', async () => {
    await request(app)
      .put('/api/admin/menu')
      .set('Cookie', cookieAdmin)
      .send({ fecha: FECHA, platillo_id: idPlatillo, precio: 42.5 });

    const res = await request(app)
      .get(`/api/menu?fecha=${FECHA}`)
      .set('Cookie', cookieAdmin);

    expect(res.status).toBe(200);
    const item = res.body.items.find(
      (i: { platillo_id: number }) => i.platillo_id === idPlatillo,
    );
    expect(item).toBeDefined();
    expect(item.imagen).toMatch(/^\/uploads\/platillos\//);
  });

  it('sirve el archivo con su content-type y lo cachea (FR-005)', async () => {
    const lista = await request(app)
      .get('/api/admin/platillos')
      .set('Cookie', cookieAdmin);
    const fila = lista.body.find((p: { id: number }) => p.id === idPlatillo);
    expect(fila?.imagen).toMatch(/^\/uploads\/platillos\/.+\.png$/);

    const res = await request(app).get(fila.imagen as string);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('image/png');
    expect(res.headers['cache-control']).toContain('max-age=86400');
    expect(res.body.length).toBeGreaterThan(0);
  });

  it('una imagen inexistente da 404 JSON, no index.html (sin fallback SPA)', async () => {
    const res = await request(app).get('/uploads/platillos/no-existe.png');

    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.body.error.code).toBe('not_found');
  });
});
