import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { SkipThrottle, Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { ActualizarPerfilDto } from './dto/actualizar-perfil.dto.js';
import type {
  AuthResponseDto,
  UsuarioPublicoDto,
} from './dto/auth-response.dto.js';
import { LoginDto } from './dto/login.dto.js';
import {
  EnlaceRecuperacionDto,
  OlvidePasswordDto,
  RestablecerPasswordDto,
} from './dto/recuperar-password.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { LIMITE_LOGIN, SOLO_POR_ORIGEN } from './limite-intentos.js';
import { RecuperacionService } from './recuperacion.service.js';
import { Evento } from '../seguridad/evento.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly recuperacion: RecuperacionService,
  ) {}

  @Post('olvide-password')
  @Evento('recuperacion_solicitada')
  @UseGuards(ThrottlerGuard)
  @SkipThrottle(SOLO_POR_ORIGEN)
  @HttpCode(HttpStatus.OK)
  async olvidePassword(
    @Body() dto: OlvidePasswordDto,
  ): Promise<{ message: string }> {
    await this.recuperacion.solicitar(dto.email);
    return {
      message:
        'Si el correo está registrado, te enviamos un enlace para cambiar la contraseña.',
    };
  }

  @Post('restablecer-password')
  @Evento('password_restablecida')
  @UseGuards(ThrottlerGuard)
  @SkipThrottle(SOLO_POR_ORIGEN)
  @HttpCode(HttpStatus.OK)
  async restablecerPassword(
    @Body() dto: RestablecerPasswordDto,
  ): Promise<{ message: string }> {
    await this.recuperacion.restablecer(dto.token, dto.password);
    return { message: 'Contraseña actualizada' };
  }

  /** Para que la web diga de qué cuenta es la contraseña que se va a cambiar. */
  @Post('restablecer-password/cuenta')
  @UseGuards(ThrottlerGuard)
  @SkipThrottle(SOLO_POR_ORIGEN)
  @HttpCode(HttpStatus.OK)
  async cuentaDelEnlace(
    @Body() dto: EnlaceRecuperacionDto,
  ): Promise<{ correo: string }> {
    return { correo: await this.recuperacion.cuentaDelEnlace(dto.token) };
  }

  @Post('register')
  @Evento('cuenta_creada')
  @UseGuards(ThrottlerGuard)
  @SkipThrottle(SOLO_POR_ORIGEN)
  register(@Body() dto: RegisterDto): Promise<AuthResponseDto> {
    return this.auth.register(dto);
  }

  @Post('login')
  @Evento('login_exitoso')
  @UseGuards(ThrottlerGuard)
  @Throttle(LIMITE_LOGIN)
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto): Promise<AuthResponseDto> {
    return this.auth.login(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @Evento('sesion_cerrada')
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(@CurrentUser('id') usuarioId: number): Promise<void> {
    return this.auth.cerrarSesion(usuarioId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  profile(@CurrentUser('id') usuarioId: number): Promise<UsuarioPublicoDto> {
    return this.auth.getProfile(usuarioId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('profile')
  @Evento('perfil_actualizado')
  actualizarPerfil(
    @CurrentUser('id') usuarioId: number,
    @Body() dto: ActualizarPerfilDto,
  ): Promise<UsuarioPublicoDto> {
    return this.auth.actualizarPerfil(usuarioId, dto);
  }
}
