import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailModule } from '@nestjs/mail';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { RolesGuard } from './guards/roles.guard.js';
import { opcionesDeLimite } from './limite-intentos.js';
import { opcionesDeCorreo } from './recuperacion.mail.js';
import { RecuperacionService } from './recuperacion.service.js';
import { opcionesJwt } from './secreto-jwt.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';

@Module({
  imports: [
    PassportModule,
    ThrottlerModule.forRoot(opcionesDeLimite),
    MailModule.forRootAsync({
      inject: [ConfigService],
      useFactory: opcionesDeCorreo,
    }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: opcionesJwt,
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, RecuperacionService, JwtStrategy, RolesGuard],
  exports: [AuthService, RolesGuard],
})
export class AuthModule {}
