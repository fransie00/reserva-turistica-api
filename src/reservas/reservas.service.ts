import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ReservaClienteDto } from './dto/reserva-response.dto.js';

const seleccion = {
  id: true,
  estado: true,
  cantidad_personas: true,
  motivo_rechazo: true,
  fecha_solicitud: true,
  bloque: {
    select: {
      fecha: true,
      hora_inicio: true,
      hora_fin: true,
      servicio: {
        select: {
          id: true,
          nombre: true,
          lugar: {
            select: { id: true, nombre: true, empresa: { select: { nombre_comercial: true } } },
          },
        },
      },
    },
  },
} as const;

@Injectable()
export class ReservasService {
  constructor(private readonly prisma: PrismaService) {}

  /** Historial completo del cliente, incluidos servicios o lugares que ya no se ofrecen. */
  async listarMias(clienteId: number): Promise<ReservaClienteDto[]> {
    const reservas = await this.prisma.reserva.findMany({
      where: { cliente_id: clienteId },
      select: seleccion,
      orderBy: [{ fecha_solicitud: 'desc' }, { id: 'desc' }],
    });

    return reservas.map(({ bloque, motivo_rechazo, ...reserva }) => {
      const { lugar, ...servicio } = bloque.servicio;
      return {
        ...reserva,
        motivo_rechazo: reserva.estado === 'rechazada' ? motivo_rechazo : null,
        fecha: bloque.fecha.toISOString().slice(0, 10),
        hora_inicio: bloque.hora_inicio,
        hora_fin: bloque.hora_fin,
        servicio,
        lugar: { id: lugar.id, nombre: lugar.nombre },
        empresa: lugar.empresa,
      };
    });
  }
}
