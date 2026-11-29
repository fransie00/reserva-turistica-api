import type { RolNombre } from '../../generated/prisma/enums.js';

/** Claims del JWT. El rol real se lee siempre de la base de datos, no del token. */
export interface JwtPayload {
  sub: number;
  email: string;
  rol: RolNombre;
  /** Fecha de emisión en segundos; la agrega la librería al firmar. */
  iat?: number;
}
