import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { EmpresaAprobadaGuard } from '../empresas/guards/empresa-aprobada.guard.js';
import { DisponibilidadService } from './disponibilidad.service.js';
import type {
  BloqueDisponibleDto,
  BloqueEmpresaDto,
  BloquesDelMesDto,
} from './dto/bloque-response.dto.js';
import { CambiarEstadoBloqueDto, MesDto } from './dto/bloque.dto.js';
import { IdPipe } from '../common/pipes/id.pipe.js';

/** Disponibilidad publicada de un lugar: solo clientes, como el catálogo. */
@Controller('lugares')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('cliente')
export class DisponibilidadPublicaController {
  constructor(private readonly disponibilidad: DisponibilidadService) {}

  @Get(':id/disponibilidad')
  listar(
    @Param('id', IdPipe) id: number,
    @Query() { mes }: MesDto,
  ): Promise<BloquesDelMesDto<BloqueDisponibleDto>> {
    return this.disponibilidad.listarDeLugar(id, mes);
  }
}

/** Publicación de bloques: solo cuentas `empresa` aprobadas. */
@Controller('bloques')
@UseGuards(JwtAuthGuard, RolesGuard, EmpresaAprobadaGuard)
@Roles('empresa')
export class BloquesController {
  constructor(private readonly disponibilidad: DisponibilidadService) {}

  @Get('mios')
  listarMios(
    @CurrentUser('id') usuarioId: number,
    @Query() { mes }: MesDto,
  ): Promise<BloquesDelMesDto<BloqueEmpresaDto>> {
    return this.disponibilidad.listarMios(usuarioId, mes);
  }

  @Patch(':id/estado')
  cambiarEstado(
    @CurrentUser('id') usuarioId: number,
    @Param('id', IdPipe) id: number,
    @Body() dto: CambiarEstadoBloqueDto,
  ): Promise<BloqueEmpresaDto> {
    return this.disponibilidad.cambiarEstado(usuarioId, id, dto.estado);
  }
}
