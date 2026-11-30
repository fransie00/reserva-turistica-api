import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { EmpresaAprobadaGuard } from '../empresas/guards/empresa-aprobada.guard.js';
import {
  CambiarEstadoServicioDto,
  GuardarServicioDto,
} from './dto/guardar-servicio.dto.js';
import type { ServicioDto } from './dto/servicio-response.dto.js';
import { ServiciosService } from './servicios.service.js';
import { Evento } from '../seguridad/evento.decorator.js';
import { IdPipe } from '../common/pipes/id.pipe.js';

/** Gestión: solo cuentas `empresa` aprobadas. El cliente ve los servicios en GET /lugares/:id. */
@Controller('servicios')
@UseGuards(JwtAuthGuard, RolesGuard, EmpresaAprobadaGuard)
@Roles('empresa')
export class ServiciosController {
  constructor(private readonly servicios: ServiciosService) {}

  @Get('mios')
  listarMios(@CurrentUser('id') usuarioId: number): Promise<ServicioDto[]> {
    return this.servicios.listarMios(usuarioId);
  }

  @Get('mios/:id')
  obtenerMio(
    @CurrentUser('id') usuarioId: number,
    @Param('id', IdPipe) id: number,
  ): Promise<ServicioDto> {
    return this.servicios.obtenerMio(usuarioId, id);
  }

  @Post()
  crear(
    @CurrentUser('id') usuarioId: number,
    @Body() dto: GuardarServicioDto,
  ): Promise<ServicioDto> {
    return this.servicios.crear(usuarioId, dto);
  }

  @Put(':id')
  actualizar(
    @CurrentUser('id') usuarioId: number,
    @Param('id', IdPipe) id: number,
    @Body() dto: GuardarServicioDto,
  ): Promise<ServicioDto> {
    return this.servicios.actualizar(usuarioId, id, dto);
  }

  @Patch(':id/estado')
  @Evento('estado_servicio_cambiado')
  cambiarEstado(
    @CurrentUser('id') usuarioId: number,
    @Param('id', IdPipe) id: number,
    @Body() dto: CambiarEstadoServicioDto,
  ): Promise<ServicioDto> {
    return this.servicios.cambiarEstado(usuarioId, id, dto.estado);
  }
}
