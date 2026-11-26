import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { EmpresaAprobadaGuard } from '../empresas/guards/empresa-aprobada.guard.js';
import { DisponibilidadService } from './disponibilidad.service.js';
import type { BloqueDisponibleDto, BloqueEmpresaDto } from './dto/bloque-response.dto.js';
import { CambiarEstadoBloqueDto, PublicarBloqueDto } from './dto/publicar-bloque.dto.js';

/** Disponibilidad publicada de un lugar: pública, como el catálogo. */
@Controller('lugares')
export class DisponibilidadPublicaController {
  constructor(private readonly disponibilidad: DisponibilidadService) {}

  @Get(':id/disponibilidad')
  listar(@Param('id', ParseIntPipe) id: number): Promise<BloqueDisponibleDto[]> {
    return this.disponibilidad.listarDeLugar(id);
  }
}

/** Publicación de bloques: solo cuentas `empresa` aprobadas. */
@Controller('bloques')
@UseGuards(JwtAuthGuard, RolesGuard, EmpresaAprobadaGuard)
@Roles('empresa')
export class BloquesController {
  constructor(private readonly disponibilidad: DisponibilidadService) {}

  @Get('mios')
  listarMios(@CurrentUser('id') usuarioId: number): Promise<BloqueEmpresaDto[]> {
    return this.disponibilidad.listarMios(usuarioId);
  }

  @Post()
  publicar(
    @CurrentUser('id') usuarioId: number,
    @Body() dto: PublicarBloqueDto,
  ): Promise<BloqueEmpresaDto> {
    return this.disponibilidad.publicar(usuarioId, dto);
  }

  @Patch(':id/estado')
  cambiarEstado(
    @CurrentUser('id') usuarioId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CambiarEstadoBloqueDto,
  ): Promise<BloqueEmpresaDto> {
    return this.disponibilidad.cambiarEstado(usuarioId, id, dto.estado);
  }
}
