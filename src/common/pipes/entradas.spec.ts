import 'reflect-metadata';
import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { MesDto } from '../../disponibilidad/dto/bloque.dto.js';
import { configurarEntradas } from './configurar-entradas.js';
import { IdPipe } from './id.pipe.js';

@Controller()
class PruebaController {
  @Get('cosas/:id')
  una(@Param('id', IdPipe) id: number) {
    return { id };
  }

  @Get('mes')
  mes(@Query() { mes }: MesDto) {
    return { mes };
  }

  @Post('texto')
  texto(@Body() cuerpo: Record<string, unknown>) {
    return cuerpo;
  }
}

describe('entradas anómalas', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      controllers: [PruebaController],
    }).compile();
    app = modulo.createNestApplication<NestExpressApplication>();
    configurarEntradas(app);
    await app.init();
  });

  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());

  it.each([
    '99999999999',
    '2147483648',
    '-99999999999',
    '0',
    '-1',
    'abc',
    '1.5',
  ])('rechaza el id %s con 400', async (id) => {
    await http().get(`/cosas/${id}`).expect(400);
  });

  it.each(['1', '2147483647'])('acepta el id %s', async (id) => {
    await http().get(`/cosas/${id}`).expect(200);
  });

  it.each([
    ['en un campo', { nombre: 'a\u0000b' }],
    ['dentro de una lista', { lista: [{ nombre: 'a\u0000b' }] }],
    ['en el nombre de un campo', { ['a\u0000b']: 1 }],
  ])('rechaza el carácter nulo %s', async (_donde, cuerpo) => {
    const r = await http().post('/texto').send(cuerpo).expect(400);
    expect(r.body.message).toBe('La entrada contiene caracteres no permitidos');
  });

  it('rechaza el carácter nulo en la query', async () => {
    await http().get('/mes?mes=%00').expect(400);
  });

  it('rechaza un JSON con demasiados niveles', async () => {
    const hondo = '{"a":'.repeat(5000) + '1' + '}'.repeat(5000);
    const r = await http()
      .post('/texto')
      .set('Content-Type', 'application/json')
      .send(hondo)
      .expect(400);
    expect(r.body.message).toBe('La entrada tiene demasiados niveles');
  });

  it('acepta texto normal con tildes, saltos de línea y listas', async () => {
    const cuerpo = { nombre: 'Volcán\nñandú 🌋', lista: [{ a: [1, 2] }] };
    const r = await http().post('/texto').send(cuerpo).expect(201);
    expect(r.body).toEqual(cuerpo);
  });

  it('rechaza el año 0000 en el mes', async () => {
    await http().get('/mes?mes=0000-01').expect(400);
    await http().get('/mes?mes=2026-12').expect(200);
  });

  it('todas las rutas con id usan IdPipe', () => {
    const src = join(import.meta.dirname, '../..');
    const sinProteger = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.controller.ts'))
      .filter((f) =>
        /@Param\([^)]*ParseIntPipe/.test(readFileSync(join(src, f), 'utf8')),
      );
    expect(sinProteger).toEqual([]);
  });
});
