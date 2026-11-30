import type { ThrottlerModuleOptions } from '@nestjs/throttler';

const MINUTO = 60_000;

/** Correo del cuerpo, normalizado igual que en los DTO. El guard corre antes de validarlos. */
const correoDe = (req: Record<string, unknown>): string => {
  const email = (req.body as { email?: unknown } | undefined)?.email;
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
};

/*
 * Límite de intentos (OWASP A2:2017). Los contadores viven en memoria: valen para una sola instancia
 * y se reinician con la API.
 *
 * - `cuenta`: frena la fuerza bruta sobre un correo, venga de donde venga.
 * - `origen`: techo por dirección IP. La web llama a la API desde su servidor, así que todos sus
 *   usuarios comparten este contador; por eso es holgado en el login.
 */
export const opcionesDeLimite: ThrottlerModuleOptions = {
  errorMessage:
    'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.',
  throttlers: [
    { name: 'origen', ttl: 10 * MINUTO, limit: 20 },
    {
      name: 'cuenta',
      ttl: 15 * MINUTO,
      limit: 10,
      getTracker: correoDe,
      // Sin correo no hay cuenta que proteger: la validación rechazará la petición.
      skipIf: (contexto) => !correoDe(contexto.switchToHttp().getRequest()),
    },
  ],
};

/** Login: más holgado por origen (compartido por toda la web) que por cuenta. */
export const LIMITE_LOGIN = { origen: { ttl: MINUTO, limit: 100 } };

/** El resto de las rutas públicas no se limita por cuenta. */
export const SOLO_POR_ORIGEN = { cuenta: true };
