import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ALGORITMO_JWT,
  exigirSecretoFuerte,
  opcionesJwt,
} from './secreto-jwt.js';

const config = (JWT_SECRET?: string) =>
  ({
    get: (nombre: string, porDefecto?: string) =>
      nombre === 'JWT_SECRET' ? JWT_SECRET : porDefecto,
  }) as unknown as ConfigService;

const BUENO = 'p7Kd2mXq9Rv4Ls8Tz1Bn6Wc3Hj5Fg0YaQe';

describe('secreto de los tokens', () => {
  it.each([
    ['falta', undefined],
    ['está vacío', ''],
    ['es corto', 'secreto'],
    ['es largo pero repetitivo', 'a'.repeat(64)],
    [
      'es el de ejemplo que estuvo publicado',
      'cambia-este-secreto-por-uno-largo-y-aleatorio',
    ],
  ])('la API no arranca si %s', (_caso, valor) => {
    expect(() => exigirSecretoFuerte(config(valor))).toThrow('JWT_SECRET');
  });

  it('acepta uno largo y aleatorio', () => {
    expect(exigirSecretoFuerte(config(BUENO))).toBe(BUENO);
  });

  it('no incluye el secreto en el mensaje de error', () => {
    expect(() => exigirSecretoFuerte(config('clave-corta-123'))).not.toThrow(
      'clave-corta-123',
    );
  });

  it('firma y acepta solo el algoritmo previsto', async () => {
    const jwt = new JwtService(opcionesJwt(config(BUENO)));
    const propio = await jwt.signAsync({ sub: 1 });
    const cabecera = JSON.parse(
      Buffer.from(propio.split('.')[0], 'base64url').toString(),
    );
    expect(cabecera.alg).toBe(ALGORITMO_JWT);
    await expect(jwt.verifyAsync(propio)).resolves.toMatchObject({ sub: 1 });

    const ajeno = await new JwtService({ secret: BUENO }).signAsync(
      { sub: 1 },
      { algorithm: 'HS512' },
    );
    await expect(jwt.verifyAsync(ajeno)).rejects.toThrow();
  });
});
