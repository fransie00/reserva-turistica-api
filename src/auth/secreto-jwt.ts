import type { ConfigService } from '@nestjs/config';
import type { JwtModuleOptions } from '@nestjs/jwt';

/** Único algoritmo con que se firman y se aceptan los tokens. */
export const ALGORITMO_JWT = 'HS256' as const;

const MIN_CARACTERES = 32;
const MIN_DISTINTOS = 10;
/** Estuvo publicado en .env.example: sirve para fabricar tokens. */
const PUBLICADOS = ['cambia-este-secreto-por-uno-largo-y-aleatorio'];

/**
 * OWASP A2:2017: quien conozca o adivine el secreto puede fabricar un token de administrador,
 * así que la API no arranca con uno débil. El mensaje nunca muestra el valor.
 */
export function exigirSecretoFuerte(config: ConfigService): string {
  const secreto = config.get<string>('JWT_SECRET') ?? '';
  if (
    secreto.length < MIN_CARACTERES ||
    new Set(secreto).size < MIN_DISTINTOS ||
    PUBLICADOS.includes(secreto)
  ) {
    throw new Error(
      `JWT_SECRET es débil: usa al menos ${MIN_CARACTERES} caracteres aleatorios (openssl rand -base64 48)`,
    );
  }
  return secreto;
}

export function opcionesJwt(config: ConfigService): JwtModuleOptions {
  return {
    secret: exigirSecretoFuerte(config),
    signOptions: {
      algorithm: ALGORITMO_JWT,
      expiresIn: config.get<string>('JWT_EXPIRES_IN', '1d') as NonNullable<
        JwtModuleOptions['signOptions']
      >['expiresIn'],
    },
    verifyOptions: { algorithms: [ALGORITMO_JWT] },
  };
}
