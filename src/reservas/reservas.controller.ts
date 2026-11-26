import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { ReservaClienteDto } from './dto/reserva-response.dto.js';
import { ReservasService } from './reservas.service.js';

/** El cliente se toma siempre del token: no hay forma de pedir las reservas de otro. */
@Controller('reservas')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('cliente')
export class ReservasController {
  constructor(private readonly reservas: ReservasService) {}

  @Get('mias')
  listarMias(@CurrentUser('id') clienteId: number): Promise<ReservaClienteDto[]> {
    return this.reservas.listarMias(clienteId);
  }
}
