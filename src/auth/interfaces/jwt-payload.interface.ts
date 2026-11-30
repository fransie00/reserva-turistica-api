import type { RolNombre } from '../../generated/prisma/enums.js';

/** Claims del JWT. El rol real se lee siempre de la base de datos, no del token. */
export interface JwtPayload {
  sub: number;
  email: string;
  rol: RolNombre;
  /** Versión de sesión al emitirlo. Los tokens antiguos no la traen y cuentan como 0. */
  ver?: number;
  /** Fecha de emisión en segundos; la agrega la librería al firmar. */
  iat?: number;
}
