import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { RowDataPacket } from 'mysql2/promise';
import { crearApp } from '../../src/app.js';
import { closePool, execute, query } from '../../src/db/pool.js';
import { env } from '../../src/config/env.js';

const app = crearApp();
const marca = Date.now();
const emailNuevo = (alias: string) => `test-priv-${alias}-${marca}@example.com`;
const PASSWORD = 'Secreta123';

/** Cuenta de prueba con consentimiento aceptado (patrón test-*@example.com). */
async function registrar(correo: string): Promise<void> {
  const res = await request(app).post('/api/auth/register').send({
    nombre: 'Alumno Privacidad',
    correo,
    password: PASSWORD,
    acepta_privacidad: true,
  });
  expect(res.status).toBe(201);
}

async function login(correo: string, password: string): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ correo, password });
  expect(res.status).toBe(200);
  const raw = res.headers['set-cookie'];
  const primera = Array.isArray(raw) ? raw[0] : raw;
  if (!primera) throw new Error('sin cookie');
  return primera.split(';')[0] ?? '';
}

afterAll(async () => {
  await execute('DELETE FROM usuario WHERE correo LIKE ?', [
    'test-%@example.com',
  ]);
  await closePool();
});

describe('GET /api/privacidad/vigente', () => {
  it('devuelve la política vigente sin sesión (FR-001)', async () => {
    const res = await request(app).get('/api/privacidad/vigente');

    expect(res.status).toBe(200);
    expect(res.body.version).toBeGreaterThanOrEqual(1);
    expect(res.body.titulo).toMatch(/privacidad/i);
    expect(res.body.contenido).toBeTypeOf('string');
    // el borrador sembrado deja constancia de que no está aprobado (FR-009)
    expect(res.body.contenido).toContain('BORRADOR');
    expect(res.body.vigente_desde).toBeDefined();

    // responde SIEMPRE la versión más alta publicada (FR-011)
    const filas = await query<RowDataPacket>(
      'SELECT MAX(version) AS maxima FROM politica_privacidad',
    );
    expect(Number(filas[0]?.maxima ?? 0)).toBe(res.body.version);
  });
});

describe('POST /api/auth/register con consentimiento', () => {
  it('rechaza el registro sin acepta_privacidad con 400 y no crea la cuenta (FR-002)', async () => {
    const correo = emailNuevo('sinacepta');
    const res = await request(app).post('/api/auth/register').send({
      nombre: 'Sin Aceptación',
      correo,
      password: PASSWORD,
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validacion');
    expect(res.body.error.message).toMatch(/aviso de privacidad/i);

    const filas = await query<RowDataPacket>(
      'SELECT id FROM usuario WHERE correo = ?',
      [correo],
    );
    expect(filas).toHaveLength(0);
  });

  it('rechaza acepta_privacidad en false con 400 y no crea la cuenta (FR-002)', async () => {
    const correo = emailNuevo('false');
    const res = await request(app).post('/api/auth/register').send({
      nombre: 'Acepta Falso',
      correo,
      password: PASSWORD,
      acepta_privacidad: false,
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validacion');
    const filas = await query<RowDataPacket>(
      'SELECT id FROM usuario WHERE correo = ?',
      [correo],
    );
    expect(filas).toHaveLength(0);
  });

  it('al aceptar, crea la cuenta y registra la versión vigente (FR-003, FR-004)', async () => {
    const correo = emailNuevo('acepta');
    await registrar(correo);

    const consentimientos = await query<RowDataPacket>(
      `SELECT p.version, c.origen
       FROM consentimiento_privacidad c
       JOIN politica_privacidad p ON p.id = c.politica_id
       JOIN usuario u ON u.id = c.usuario_id
       WHERE u.correo = ?`,
      [correo],
    );
    expect(consentimientos).toHaveLength(1);
    const fila = consentimientos[0];
    expect(fila?.origen).toBe('registro');
    expect(fila?.version).toBeGreaterThanOrEqual(1);
  });
});

describe('GET /api/admin/consentimientos', () => {
  it('el administrador ve el listado con el consentimiento recién creado (FR-005)', async () => {
    const correo = emailNuevo('listado');
    await registrar(correo);

    const cookie = await login('admin@itsh.mx', env.SEED_ADMIN_PASSWORD);
    const res = await request(app)
      .get('/api/admin/consentimientos')
      .set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const propio = (res.body as Array<Record<string, unknown>>).find(
      (c) => c['correo'] === correo,
    );
    expect(propio).toBeDefined();
    expect(propio?.['version']).toBeGreaterThanOrEqual(1);
    expect(propio?.['nombre']).toBe('Alumno Privacidad');
    expect(propio?.['aceptado_en']).toBeDefined();
    // la respuesta no expone información interna (§15)
    expect(JSON.stringify(res.body)).not.toContain('password');
  });

  it('responde 401 sin sesión (FR-005)', async () => {
    const res = await request(app).get('/api/admin/consentimientos');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('no_autorizado');
  });

  it('responde 403 a cliente, cajero y cocinero (FR-005)', async () => {
    const correo = emailNuevo('cliente403');
    await registrar(correo);

    const cookies = [
      await login(correo, PASSWORD),
      await login('cajero@itsh.mx', env.SEED_CAJERO_PASSWORD),
      await login('cocinero@itsh.mx', env.SEED_COCINERO_PASSWORD),
    ];

    for (const cookie of cookies) {
      const res = await request(app)
        .get('/api/admin/consentimientos')
        .set('Cookie', cookie);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('prohibido');
    }
  });
});
