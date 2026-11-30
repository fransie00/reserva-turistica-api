import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { esFuturo } from '../disponibilidad/reglas.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CrearReservaDto } from './dto/crear-reserva.dto.js';
import type { ReservaClienteDto } from './dto/reserva-response.dto.js';
import { MAX_CUPOS_POR_CLIENTE, MENSAJE_MAXIMO } from './limite-cupos.js';

const seleccion = {
  id: true,
  estado: true,
  cantidad_personas: true,
  acompanantes: {
    select: { nombre_completo: true, rut: true },
    orderBy: { id: 'asc' },
  },
  motivo_rechazo: true,
  motivo_cancelacion: true,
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
            select: {
              id: true,
              nombre: true,
              telefono: true,
              empresa: {
                select: {
                  nombre_comercial: true,
                  usuario: { select: { email: true, telefono: true } },
                },
              },
            },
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
  acompanantes: ReservaClienteDto['acompanantes'];
  motivo_rechazo: string | null;
  motivo_cancelacion: string | null;
  fecha_solicitud: Date;
  bloque: {
    fecha: Date;
    hora_inicio: string;
    hora_fin: string;
    servicio: {
      id: number;
      nombre: string;
      lugar: {
        id: number;
        nombre: string;
        telefono: string | null;
        empresa: {
          nombre_comercial: string;
          usuario: { email: string; telefono: string | null };
        };
      };
    };
  };
}

const aCliente = ({
  bloque,
  motivo_rechazo,
  motivo_cancelacion,
  ...reserva
}: ReservaDb): ReservaClienteDto => {
  const { lugar, ...servicio } = bloque.servicio;
  const motivo = reserva.estado === 'cancelada' ? motivo_cancelacion : null;
  return {
    ...reserva,
    motivo_rechazo: reserva.estado === 'rechazada' ? motivo_rechazo : null,
    motivo_cancelacion: motivo,
    fecha: bloque.fecha.toISOString().slice(0, 10),
    hora_inicio: bloque.hora_inicio,
    hora_fin: bloque.hora_fin,
    servicio,
    lugar: { id: lugar.id, nombre: lugar.nombre },
    empresa: {
      nombre_comercial: lugar.empresa.nombre_comercial,
      contacto: motivo
        ? {
            email: lugar.empresa.usuario.email,
            telefono: lugar.telefono ?? lugar.empresa.usuario.telefono,
          }
        : null,
    },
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
  async crear(
    clienteId: number,
    dto: CrearReservaDto,
  ): Promise<ReservaClienteDto> {
    const acompanantes = dto.acompanantes ?? [];
    if (acompanantes.length !== dto.cantidad_personas - 1) {
      throw new BadRequestException(
        'Ingresa el nombre y RUT de cada acompañante',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const bloque = await tx.bloqueHorario.findFirst({
        where: {
          id: dto.bloque_id,
          estado: 'disponible',
          servicio: {
            estado: 'disponible',
            lugar: {
              activo: true,
              empresa: { verificada: true, usuario: { activo: true } },
            },
          },
        },
        select: { fecha: true, hora_inicio: true },
      });
      if (!bloque || !esFuturo(bloque)) {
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
        throw new ConflictException(
          'No quedan cupos suficientes en ese horario',
        );
      }
      // La actualización anterior bloquea la fila de la salida hasta el final de la transacción:
      // una solicitud simultánea espera aquí y ya ve esta reserva. Si se rechaza, se deshace todo.
      const { _sum } = await tx.reserva.aggregate({
        where: {
          cliente_id: clienteId,
          bloque_id: dto.bloque_id,
          estado: { in: ['pendiente', 'aceptada'] },
        },
        _sum: { cantidad_personas: true },
      });
      const previos = _sum.cantidad_personas ?? 0;
      if (previos + dto.cantidad_personas > MAX_CUPOS_POR_CLIENTE) {
        throw new ConflictException(
          `${MENSAJE_MAXIMO}. Ya tienes ${previos} en este horario.`,
        );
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
          acompanantes: {
            create: acompanantes.map(({ nombre_completo, rut }) => ({
              nombre_completo,
              rut,
            })),
          },
        },
        select: seleccion,
      });
      return aCliente(reserva);
    });
  }
}
