import { Module } from '@nestjs/common';
import { EmpresasModule } from '../empresas/empresas.module.js';
import {
  BloquesController,
  DisponibilidadPublicaController,
} from './disponibilidad.controller.js';
import { DisponibilidadService } from './disponibilidad.service.js';
import { HorariosController } from './horarios.controller.js';
import { HorariosService } from './horarios.service.js';

@Module({
  imports: [EmpresasModule],
  controllers: [
    DisponibilidadPublicaController,
    BloquesController,
    HorariosController,
  ],
  providers: [DisponibilidadService, HorariosService],
})
export class DisponibilidadModule {}
