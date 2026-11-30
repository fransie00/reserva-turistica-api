import {
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ActualizarPerfilDto } from './dto/actualizar-perfil.dto.js';
import type {
  AuthResponseDto,
  UsuarioPublicoDto,
} from './dto/auth-response.dto.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import type { JwtPayload } from './interfaces/jwt-payload.interface.js';
import { aUsuarioPublico } from './usuario-publico.mapper.js';

const BCRYPT_ROUNDS = 10;

/** Código de Prisma para violación de restricción única. */
const PRISMA_UNIQUE_VIOLATION = 'P2002';

@Injectable()
export class AuthService {
  /** Hash descartable para igualar el tiempo de respuesta cuando el email no existe. */
  private dummyHash?: Promise<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    const rol = await this.prisma.rol.findUnique({
      where: { nombre: dto.rol },
    });
    if (!rol) {
      throw new InternalServerErrorException(
        'Roles no inicializados. Ejecuta el seed (pnpm prisma:seed).',
      );
    }

    const password_hash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    try {
      const usuario = await this.prisma.usuario.create({
        data: {
          rol_id: rol.id,
          rut: dto.rut,
          nombre_completo: dto.nombre_completo,
          email: dto.email,
          password_hash,
          telefono: dto.telefono,
        },
        include: { rol: true },
      });
      return this.emitirSesion(
        aUsuarioPublico(usuario),
        usuario.sesion_version,
      );
    } catch (error) {
      if (this.esViolacionUnica(error)) {
        throw new ConflictException(this.mensajeConflicto(error));
      }
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { email: dto.email },
      include: { rol: true },
    });

    // Siempre se compara un hash, exista o no el usuario, para no revelar emails registrados por tiempo de respuesta.
    const hash = usuario?.password_hash ?? (await this.obtenerDummyHash());
    const coincide = await bcrypt.compare(dto.password, hash);

    if (!usuario || !coincide) {
      throw new UnauthorizedException('Credenciales inválidas');
    }
    if (!usuario.activo) {
      throw new ForbiddenException('La cuenta está desactivada');
    }

    return this.emitirSesion(aUsuarioPublico(usuario), usuario.sesion_version);
  }

  /** Invalida todos los tokens emitidos para la cuenta, en todos sus dispositivos. */
  async cerrarSesion(usuarioId: number): Promise<void> {
    await this.prisma.usuario.update({
      where: { id: usuarioId },
      data: { sesion_version: { increment: 1 } },
    });
  }

  async getProfile(usuarioId: number): Promise<UsuarioPublicoDto> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      include: { rol: true },
    });
    if (!usuario) throw new NotFoundException('Usuario no encontrado');
    return aUsuarioPublico(usuario);
  }

  async actualizarPerfil(
    usuarioId: number,
    dto: ActualizarPerfilDto,
  ): Promise<UsuarioPublicoDto> {
    const usuario = await this.prisma.usuario.update({
      where: { id: usuarioId },
      data: { telefono: dto.telefono },
      include: { rol: true },
    });
    return aUsuarioPublico(usuario);
  }

  private async emitirSesion(
    usuario: UsuarioPublicoDto,
    version: number,
  ): Promise<AuthResponseDto> {
    const payload: JwtPayload = {
      sub: usuario.id,
      email: usuario.email,
      rol: usuario.rol,
      ver: version,
    };
    return { access_token: await this.jwt.signAsync(payload), usuario };
  }

  private obtenerDummyHash(): Promise<string> {
    this.dummyHash ??= bcrypt.hash('contraseña-descartable', BCRYPT_ROUNDS);
    return this.dummyHash;
  }

  private esViolacionUnica(
    error: unknown,
  ): error is { code: string; meta?: unknown; message?: string } {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code: unknown }).code === PRISMA_UNIQUE_VIOLATION
    );
  }

  private mensajeConflicto(error: {
    meta?: unknown;
    message?: string;
  }): string {
    const pista =
      `${JSON.stringify(error.meta ?? '')} ${error.message ?? ''}`.toLowerCase();
    if (pista.includes('email')) return 'El email ya está registrado';
    if (pista.includes('rut')) return 'El RUT ya está registrado';
    return 'El email o el RUT ya están registrados';
  }
}
