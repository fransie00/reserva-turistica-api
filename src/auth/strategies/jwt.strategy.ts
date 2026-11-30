import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { UsuarioPublicoDto } from '../dto/auth-response.dto.js';
import { ALGORITMO_JWT } from '../secreto-jwt.js';
import { aUsuarioPublico } from '../usuario-publico.mapper.js';
import type { JwtPayload } from '../interfaces/jwt-payload.interface.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      algorithms: [ALGORITMO_JWT],
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  /**
   * Se ejecuta con un token ya verificado (firma y expiración).
   * Consulta el usuario en cada petición: si fue desactivado, eliminado
   * cambió de rol o cerró
   * sesión, el efecto es inmediato aunque el token siga vigente.
   */
  async validate(payload: JwtPayload): Promise<UsuarioPublicoDto> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: payload.sub },
      include: { rol: true },
    });

    if (!usuario || !usuario.activo) {
      throw new UnauthorizedException('Token inválido o usuario inactivo');
    }
    if ((payload.ver ?? 0) !== usuario.sesion_version) {
      throw new UnauthorizedException(
        'La sesión se cerró: inicia sesión otra vez',
      );
    }
    // `iat` viene en segundos.
    const cambio = usuario.password_cambiada_en;
    if (cambio && (payload.iat ?? 0) < Math.floor(cambio.getTime() / 1000)) {
      throw new UnauthorizedException(
        'La contraseña cambió: inicia sesión otra vez',
      );
    }

    return aUsuarioPublico(usuario);
  }
}
