import type { RolNombre } from '../../generated/prisma/enums.js';

/** Datos públicos del usuario: nunca incluye `password_hash`. */
export interface UsuarioPublicoDto {
  id: number;
  rut: string;
  nombre_completo: string;
  email: string;
  telefono: string | null;
  rol: RolNombre;
  activo: boolean;
}

export interface AuthResponseDto {
  access_token: string;
  usuario: UsuarioPublicoDto;
}
