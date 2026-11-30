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
