import { SetMetadata } from '@nestjs/common';
import type { RolNombre } from '../../generated/prisma/enums.js';

export const ROLES_KEY = 'roles';

/** Restringe un handler o controlador a los roles indicados. Usar con `JwtAuthGuard` + `RolesGuard`. */
export const Roles = (
  ...roles: RolNombre[]
): MethodDecorator & ClassDecorator => SetMetadata(ROLES_KEY, roles);
