import { Module } from '@nestjs/common';
import { EmpresasModule } from '../empresas/empresas.module.js';
import { BloquesController, DisponibilidadPublicaController } from './disponibilidad.controller.js';
import { DisponibilidadService } from './disponibilidad.service.js';

@Module({
  imports: [EmpresasModule],
  controllers: [DisponibilidadPublicaController, BloquesController],
  providers: [DisponibilidadService],
})
export class DisponibilidadModule {}
