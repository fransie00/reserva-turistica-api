import { Controller, Get } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { activarCabecerasDeSeguridad } from './cabeceras.js';

@Controller('prueba')
class PruebaController {
  @Get()
  ver() {
    return { ok: true };
  }
}

describe('cabeceras de seguridad', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      controllers: [PruebaController],
    }).compile();
    app = modulo.createNestApplication<NestExpressApplication>();
    activarCabecerasDeSeguridad(app);
    await app.init();
  });

  afterAll(() => app.close());

  it.each(['/prueba', '/no-existe'])(
    'protege la respuesta de %s',
    async (ruta) => {
      const { headers } = await request(app.getHttpServer()).get(ruta);

      expect(headers['content-security-policy']).toContain(
        "frame-ancestors 'none'",
      );
      expect(headers['x-frame-options']).toBe('DENY');
      expect(headers['x-content-type-options']).toBe('nosniff');
      expect(headers['cross-origin-resource-policy']).toBe('same-origin');
      expect(headers['cross-origin-opener-policy']).toBe('same-origin');
      expect(headers['permissions-policy']).toBe(
        'camera=(), microphone=(), geolocation=()',
      );
      expect(headers['x-powered-by']).toBeUndefined();
    },
  );

  // HSTS se activará cuando el despliegue tenga HTTPS.
  it('no envía HSTS todavía', async () => {
    const { headers } = await request(app.getHttpServer()).get('/prueba');
    expect(headers['strict-transport-security']).toBeUndefined();
  });
});
