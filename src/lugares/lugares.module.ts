import { Module } from '@nestjs/common';
import { EmpresasModule } from '../empresas/empresas.module.js';
import { AlmacenImagenes } from './almacen-imagenes.service.js';
import { LugaresController } from './lugares.controller.js';
import { LugaresService } from './lugares.service.js';

@Module({
  imports: [EmpresasModule],
  controllers: [LugaresController],
  providers: [LugaresService, AlmacenImagenes],
})
export class LugaresModule {}
