import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import type { UsuarioPublicoDto } from '../../auth/dto/auth-response.dto.js';
import { PrismaService } from '../../prisma/prisma.service.js';

/**
 * Solo deja pasar a cuentas cuya empresa fue aprobada por un administrador.
 * Va después de la autenticación: `@UseGuards(JwtAuthGuard, RolesGuard, EmpresaAprobadaGuard)`.
 * Consulta en cada petición, así revocar la aprobación tiene efecto inmediato.
 */
@Injectable()
export class EmpresaAprobadaGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { user } = context
      .switchToHttp()
      .getRequest<Request & { user?: UsuarioPublicoDto }>();

    const empresa = user
      ? await this.prisma.empresa.findUnique({
          where: { usuario_id: user.id },
          select: { verificada: true },
        })
      : null;

    if (!empresa?.verificada) {
      throw new ForbiddenException(
        'Tu empresa aún no ha sido aprobada por un administrador',
      );
    }
    return true;
  }
}
