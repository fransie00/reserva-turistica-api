import { ConflictException, Injectable } from '@nestjs/common';
import { dentroDelHorario, esFuturo } from '../disponibilidad/reglas.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CrearReservaDto } from './dto/crear-reserva.dto.js';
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

const SIN_DISPONIBILIDAD = 'Ese horario ya no está disponible. Elige otro.';

interface ReservaDb {
  id: number;
  estado: ReservaClienteDto['estado'];
  cantidad_personas: number;
  motivo_rechazo: string | null;
  fecha_solicitud: Date;
  bloque: {
    fecha: Date;
    hora_inicio: string;
    hora_fin: string;
    servicio: {
      id: number;
      nombre: string;
      lugar: { id: number; nombre: string; empresa: { nombre_comercial: string } };
    };
  };
}

const aCliente = ({ bloque, motivo_rechazo, ...reserva }: ReservaDb): ReservaClienteDto => {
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
};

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

    return reservas.map(aCliente);
  }

  /**
   * Registra la solicitud en estado pendiente y descuenta los cupos.
   * El descuento es condicional y va en la misma transacción: dos solicitudes
   * simultáneas no pueden vender más cupos que los publicados.
   */
  async crear(clienteId: number, dto: CrearReservaDto): Promise<ReservaClienteDto> {
    return this.prisma.$transaction(async (tx) => {
      const bloque = await tx.bloqueHorario.findFirst({
        where: {
          id: dto.bloque_id,
          estado: 'disponible',
          servicio: {
            estado: 'disponible',
            lugar: { activo: true, empresa: { verificada: true, usuario: { activo: true } } },
          },
        },
        select: {
          fecha: true,
          hora_inicio: true,
          hora_fin: true,
          servicio: { select: { lugar: { select: { horarios: true } } } },
        },
      });
      if (!bloque || !esFuturo(bloque) || !dentroDelHorario(bloque, bloque.servicio.lugar.horarios)) {
        throw new ConflictException(SIN_DISPONIBILIDAD);
      }

      const { count } = await tx.bloqueHorario.updateMany({
        where: {
          id: dto.bloque_id,
          estado: 'disponible',
          cupos_disponibles: { gte: dto.cantidad_personas },
        },
        data: { cupos_disponibles: { decrement: dto.cantidad_personas } },
      });
      if (count === 0) {
        throw new ConflictException('No quedan cupos suficientes en ese horario');
      }
      await tx.bloqueHorario.updateMany({
        where: { id: dto.bloque_id, cupos_disponibles: 0 },
        data: { estado: 'completo' },
      });

      const reserva = await tx.reserva.create({
        data: {
          cliente_id: clienteId,
          bloque_id: dto.bloque_id,
          cantidad_personas: dto.cantidad_personas,
          notas: dto.notas || null,
        },
        select: seleccion,
      });
      return aCliente(reserva);
    });
  }
}
