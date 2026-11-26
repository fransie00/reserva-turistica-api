import { Module } from '@nestjs/common';
import { EmpresasController } from './empresas.controller.js';
import { EmpresasService } from './empresas.service.js';
import { EmpresaAprobadaGuard } from './guards/empresa-aprobada.guard.js';

@Module({
  controllers: [EmpresasController],
  providers: [EmpresasService, EmpresaAprobadaGuard],
  exports: [EmpresaAprobadaGuard],
})
export class EmpresasModule {}
