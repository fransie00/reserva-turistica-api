import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { EmpresasModule } from '../empresas/empresas.module.js';
import { ReservasController } from './reservas.controller.js';
import { ReservasService } from './reservas.service.js';
import { SolicitudesController } from './solicitudes.controller.js';
import { SolicitudesService } from './solicitudes.service.js';

@Module({
  imports: [AuthModule, EmpresasModule],
  controllers: [ReservasController, SolicitudesController],
  providers: [ReservasService, SolicitudesService],
})
export class ReservasModule {}
