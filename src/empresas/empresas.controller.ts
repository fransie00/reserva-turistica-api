import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { CambiarVerificacionDto } from './dto/cambiar-verificacion.dto.js';
import type {
  EmpresaAdminDto,
  EmpresaPrivadaDto,
  EmpresaPublicaDto,
} from './dto/empresa-response.dto.js';
import { FiltroEmpresasDto } from './dto/filtro-empresas.dto.js';
import { GuardarEmpresaDto } from './dto/guardar-empresa.dto.js';
import { EmpresasService } from './empresas.service.js';
import { Evento } from '../seguridad/evento.decorator.js';
import { IdPipe } from '../common/pipes/id.pipe.js';

@Controller('empresas')
export class EmpresasController {
  constructor(private readonly empresas: EmpresasService) {}

  /** Catálogo público de empresas verificadas. */
  @Get()
  listar(@Query() filtro: FiltroEmpresasDto): Promise<EmpresaPublicaDto[]> {
    return this.empresas.listarVerificadas(filtro.buscar);
  }

  // --- Rutas estáticas antes de ':id' para que no se interpreten como un id ---

  @Get('mi-empresa')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('empresa')
  miEmpresa(@CurrentUser('id') usuarioId: number): Promise<EmpresaPrivadaDto> {
    return this.empresas.obtenerMiEmpresa(usuarioId);
  }

  @Put('mi-empresa')
  @Evento('empresa_guardada')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('empresa')
  guardarMiEmpresa(
    @CurrentUser('id') usuarioId: number,
    @Body() dto: GuardarEmpresaDto,
  ): Promise<EmpresaPrivadaDto> {
    return this.empresas.guardarMiEmpresa(usuarioId, dto);
  }

  @Get('admin/todas')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  todas(): Promise<EmpresaAdminDto[]> {
    return this.empresas.listarTodas();
  }

  @Patch(':id/verificacion')
  @Evento('verificacion_empresa_cambiada')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  cambiarVerificacion(
    @Param('id', IdPipe) id: number,
    @Body() dto: CambiarVerificacionDto,
  ): Promise<EmpresaPrivadaDto> {
    return this.empresas.cambiarVerificacion(id, dto);
  }

  @Get(':id')
  detalle(@Param('id', IdPipe) id: number): Promise<EmpresaPublicaDto> {
    return this.empresas.obtenerVerificada(id);
  }
}
