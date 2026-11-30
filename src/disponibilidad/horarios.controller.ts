import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { EmpresaAprobadaGuard } from '../empresas/guards/empresa-aprobada.guard.js';
import { EliminarHorarioDto } from './dto/eliminar-horario.dto.js';
import { AplicarHorarioDto, GuardarHorarioDto } from './dto/horario.dto.js';
import type {
  AplicacionDto,
  HorarioDto,
  ImpactoDto,
  ResumenServicioDto,
  SalidasSueltasDto,
} from './dto/horario-response.dto.js';
import { HorariosService } from './horarios.service.js';
import { Evento } from '../seguridad/evento.decorator.js';
import { IdPipe } from '../common/pipes/id.pipe.js';

/** Horarios reutilizables: solo cuentas `empresa` aprobadas, y solo los propios. */
@Controller('horarios')
@UseGuards(JwtAuthGuard, RolesGuard, EmpresaAprobadaGuard)
@Roles('empresa')
export class HorariosController {
  constructor(private readonly horarios: HorariosService) {}

  @Get('mios')
  listar(@CurrentUser('id') usuarioId: number): Promise<HorarioDto[]> {
    return this.horarios.listar(usuarioId);
  }

  @Get('sueltas')
  sueltas(@CurrentUser('id') usuarioId: number): Promise<SalidasSueltasDto[]> {
    return this.horarios.sueltas(usuarioId);
  }

  @Get('resumen')
  resumen(@CurrentUser('id') usuarioId: number): Promise<ResumenServicioDto[]> {
    return this.horarios.resumen(usuarioId);
  }

  @Post()
  crear(
    @CurrentUser('id') usuarioId: number,
    @Body() dto: GuardarHorarioDto,
  ): Promise<HorarioDto> {
    return this.horarios.crear(usuarioId, dto);
  }

  @Put(':id')
  actualizar(
    @CurrentUser('id') usuarioId: number,
    @Param('id', IdPipe) id: number,
    @Body() dto: GuardarHorarioDto,
  ): Promise<HorarioDto> {
    return this.horarios.actualizar(usuarioId, id, dto);
  }

  @Get(':id/impacto')
  impacto(
    @CurrentUser('id') usuarioId: number,
    @Param('id', IdPipe) id: number,
  ): Promise<ImpactoDto> {
    return this.horarios.impacto(usuarioId, id);
  }

  @Post(':id/eliminar')
  @Evento('horario_eliminado')
  @HttpCode(204)
  eliminar(
    @CurrentUser('id') usuarioId: number,
    @Param('id', IdPipe) id: number,
    @Body() { motivo }: EliminarHorarioDto,
  ): Promise<void> {
    return this.horarios.eliminar(usuarioId, id, motivo);
  }

  @Post(':id/aplicar')
  aplicar(
    @CurrentUser('id') usuarioId: number,
    @Param('id', IdPipe) id: number,
    @Body() dto: AplicarHorarioDto,
  ): Promise<AplicacionDto> {
    return this.horarios.aplicar(usuarioId, id, dto);
  }
}
