import type { RolNombre } from '../generated/prisma/enums.js';
import type { UsuarioPublicoDto } from './dto/auth-response.dto.js';

interface UsuarioConRol {
  id: number;
  rut: string;
  nombre_completo: string;
  email: string;
  telefono: string | null;
  activo: boolean;
  rol: { nombre: RolNombre };
}

/** Proyecta un usuario de base de datos a su forma pública (nunca incluye `password_hash`). */
export function aUsuarioPublico(usuario: UsuarioConRol): UsuarioPublicoDto {
  return {
    id: usuario.id,
    rut: usuario.rut,
    nombre_completo: usuario.nombre_completo,
    email: usuario.email,
    telefono: usuario.telefono,
    rol: usuario.rol.nombre,
    activo: usuario.activo,
  };
}
