import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { EmpresaAprobadaGuard } from '../empresas/guards/empresa-aprobada.guard.js';
import { RechazarSolicitudDto } from './dto/rechazar-solicitud.dto.js';
import type { SolicitudDto } from './dto/solicitud-response.dto.js';
import { SolicitudesService } from './solicitudes.service.js';
import { Evento } from '../seguridad/evento.decorator.js';
import { IdPipe } from '../common/pipes/id.pipe.js';

/** La empresa se toma siempre del token: solo se ven y responden sus propias solicitudes. */
@Controller('solicitudes')
@UseGuards(JwtAuthGuard, RolesGuard, EmpresaAprobadaGuard)
@Roles('empresa')
export class SolicitudesController {
  constructor(private readonly solicitudes: SolicitudesService) {}

  @Get()
  listar(@CurrentUser('id') usuarioId: number): Promise<SolicitudDto[]> {
    return this.solicitudes.listar(usuarioId);
  }

  @Patch(':id/aceptar')
  @Evento('solicitud_aceptada')
  aceptar(
    @CurrentUser('id') usuarioId: number,
    @Param('id', IdPipe) id: number,
  ): Promise<SolicitudDto> {
    return this.solicitudes.aceptar(usuarioId, id);
  }

  @Patch(':id/rechazar')
  @Evento('solicitud_rechazada')
  rechazar(
    @CurrentUser('id') usuarioId: number,
    @Param('id', IdPipe) id: number,
    @Body() dto: RechazarSolicitudDto,
  ): Promise<SolicitudDto> {
    return this.solicitudes.rechazar(usuarioId, id, dto.motivo);
  }
}
