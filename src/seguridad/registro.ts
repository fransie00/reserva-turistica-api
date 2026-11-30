import { Logger } from '@nestjs/common';
import type { Request } from 'express';

/*
 * Registro de eventos de seguridad (OWASP A10:2017). Una línea JSON por evento, con el logger de Nest.
 * Solo se escriben datos elegidos uno a uno: nunca el cuerpo, las cabeceras ni la query, que pueden
 * traer contraseñas, tokens o RUT.
 */
const logger = new Logger('Seguridad');

export type Peticion = Request & { user?: { id: number; rol: string } };

/** "ana.perez@mail.com" -> "a***@mail.com": permite reconocer la cuenta sin guardar el correo. */
const ocultarCorreo = (email: unknown): string | undefined => {
  if (typeof email !== 'string') return undefined;
  const [usuario, dominio] = email.trim().toLowerCase().split('@');
  return dominio
    ? `${usuario.slice(0, 1)}***@${dominio.slice(0, 80)}`
    : undefined;
};

export function registrar(
  nivel: 'log' | 'warn' | 'error',
  evento: string,
  peticion: Peticion,
  datos: Record<string, unknown> = {},
): void {
  const ruta = (peticion.route as { path?: string } | undefined)?.path;
  const cuerpo = peticion.body as { email?: unknown } | undefined;
  // JSON.stringify escapa los saltos de línea: un valor no puede falsificar otra entrada.
  logger[nivel](
    JSON.stringify({
      evento,
      usuario: peticion.user?.id,
      rol: peticion.user?.rol,
      cuenta: ocultarCorreo(cuerpo?.email),
      metodo: peticion.method,
      ruta,
      objetivo: peticion.params?.id,
      ip: peticion.ip,
      ...datos,
    }),
  );
}
