import { Module } from '@nestjs/common';
import { EmpresasModule } from '../empresas/empresas.module.js';
import { ServiciosController } from './servicios.controller.js';
import { ServiciosService } from './servicios.service.js';

@Module({
  imports: [EmpresasModule],
  controllers: [ServiciosController],
  providers: [ServiciosService],
})
export class ServiciosModule {}
