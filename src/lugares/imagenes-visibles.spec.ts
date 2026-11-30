import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { servirImagenes } from './imagenes-visibles.js';

const ARCHIVO = '3f2b8c1a-9d4e-4a7b-8c2d-1e5f6a7b8c9d.png';

describe('imágenes de los lugares', () => {
  let app: NestExpressApplication;
  let carpeta: string;
  const findFirst = vi.fn();

  beforeAll(async () => {
    carpeta = mkdtempSync(join(tmpdir(), 'imagenes-'));
    writeFileSync(join(carpeta, ARCHIVO), 'contenido');
    writeFileSync(join(carpeta, 'secreto.txt'), 'no publicar');
    const modulo = await Test.createTestingModule({}).compile();
    app = modulo.createNestApplication<NestExpressApplication>();
    servirImagenes(
      app,
      { imagenLugar: { findFirst } } as unknown as PrismaService,
      carpeta,
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    rmSync(carpeta, { recursive: true, force: true });
  });

  beforeEach(() => findFirst.mockReset());

  const pedir = (ruta: string) => request(app.getHttpServer()).get(ruta);

  it('sirve la imagen de una empresa aprobada y activa', async () => {
    findFirst.mockResolvedValue({ id: 1 });
    await pedir(`/uploads/${ARCHIVO}`).expect(200);
    expect(findFirst.mock.calls[0][0].where).toEqual({
      archivo: ARCHIVO,
      lugar: { empresa: { verificada: true, usuario: { activo: true } } },
    });
  });

  it('responde 404 si la empresa no está aprobada o la cuenta está inactiva', async () => {
    findFirst.mockResolvedValue(null);
    await pedir(`/uploads/${ARCHIVO}`).expect(404);
  });

  it('obliga al navegador a volver a preguntar', async () => {
    findFirst.mockResolvedValue({ id: 1 });
    const r = await pedir(`/uploads/${ARCHIVO}`);
    expect(r.headers['cache-control']).toBe('no-cache');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
  });

  it.each([
    '/uploads/secreto.txt',
    '/uploads/..%2fpackage.json',
    `/uploads/%33${ARCHIVO.slice(1)}`,
  ])('no sirve nombres que no genera la aplicación: %s', async (ruta) => {
    findFirst.mockResolvedValue({ id: 1 });
    await pedir(ruta).expect(404);
    expect(findFirst).not.toHaveBeenCalled();
  });
});

describe('imágenes guardadas en Cloudinary', () => {
  let app: NestExpressApplication;
  const findFirst = vi.fn();
  const descarga = vi.fn();

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({}).compile();
    app = modulo.createNestApplication<NestExpressApplication>();
    servirImagenes(
      app,
      { imagenLugar: { findFirst } } as unknown as PrismaService,
      join(tmpdir(), 'sin-imagenes'),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    process.env.CLOUDINARY_URL = 'cloudinary://clave:secreto@nube';
    findFirst.mockReset().mockResolvedValue({ id: 1 });
    descarga.mockReset().mockResolvedValue(new Response('contenido'));
    vi.stubGlobal('fetch', descarga);
  });

  afterEach(() => {
    delete process.env.CLOUDINARY_URL;
    vi.unstubAllGlobals();
  });

  const pedir = () => request(app.getHttpServer()).get(`/uploads/${ARCHIVO}`);

  it('la trae con una URL firmada y la entrega desde la API', async () => {
    const r = await pedir().expect(200);
    expect(r.headers['content-type']).toBe('image/png');
    expect(r.headers['cache-control']).toBe('no-cache');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.body.toString()).toBe('contenido');
    expect(descarga.mock.calls[0][0]).toMatch(
      /^https:\/\/res\.cloudinary\.com\/nube\/image\/authenticated\/s--[\w-]+--\//,
    );
  });

  it('no la pide a Cloudinary si la empresa ya no está aprobada', async () => {
    findFirst.mockResolvedValue(null);
    await pedir().expect(404);
    expect(descarga).not.toHaveBeenCalled();
  });

  it('responde 404 si Cloudinary no la tiene', async () => {
    descarga.mockResolvedValue(new Response(null, { status: 404 }));
    await pedir().expect(404);
  });

  it('responde error si Cloudinary falla', async () => {
    descarga.mockResolvedValue(new Response(null, { status: 401 }));
    await pedir().expect(500);
  });
});
