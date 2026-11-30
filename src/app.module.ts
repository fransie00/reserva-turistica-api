import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { DisponibilidadModule } from './disponibilidad/disponibilidad.module.js';
import { EmpresasModule } from './empresas/empresas.module.js';
import { LugaresModule } from './lugares/lugares.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ReservasModule } from './reservas/reservas.module.js';
import { RegistroEventosModule } from './seguridad/registro-eventos.module.js';
import { ServiciosModule } from './servicios/servicios.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    RegistroEventosModule,
    AuthModule,
    EmpresasModule,
    LugaresModule,
    ServiciosModule,
    DisponibilidadModule,
    ReservasModule,
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'reserva-turistica-api',
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
