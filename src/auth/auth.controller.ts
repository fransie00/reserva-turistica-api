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
import { AuthService } from './auth.service.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { ActualizarPerfilDto } from './dto/actualizar-perfil.dto.js';
import type {
  AuthResponseDto,
  UsuarioPublicoDto,
} from './dto/auth-response.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  register(@Body() dto: RegisterDto): Promise<AuthResponseDto> {
    return this.auth.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto): Promise<AuthResponseDto> {
    return this.auth.login(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  profile(@CurrentUser('id') usuarioId: number): Promise<UsuarioPublicoDto> {
    return this.auth.getProfile(usuarioId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('profile')
  actualizarPerfil(
    @CurrentUser('id') usuarioId: number,
    @Body() dto: ActualizarPerfilDto,
  ): Promise<UsuarioPublicoDto> {
    return this.auth.actualizarPerfil(usuarioId, dto);
  }
}
