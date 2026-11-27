import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { aFechaTexto } from '../common/utils/fecha.util.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { SolicitudDto } from './dto/solicitud-response.dto.js';

const seleccion = {
  id: true,
  estado: true,
  cantidad_personas: true,
  acompanantes: {
    select: { nombre_completo: true, rut: true },
    orderBy: { id: 'asc' },
  },
  notas: true,
  motivo_rechazo: true,
  motivo_cancelacion: true,
  fecha_solicitud: true,
  cliente: {
    select: {
      nombre_completo: true,
      rut: true,
      email: true,
      telefono: true,
    },
  },
  bloque: {
    select: {
      fecha: true,
      hora_inicio: true,
      hora_fin: true,
      servicio: {
        select: {
          id: true,
          nombre: true,
          lugar: { select: { id: true, nombre: true } },
        },
      },
    },
  },
} satisfies Prisma.ReservaSelect;

type SolicitudDb = Prisma.ReservaGetPayload<{ select: typeof seleccion }>;

const aDto = ({ bloque, ...reserva }: SolicitudDb): SolicitudDto => {
  const { lugar, ...servicio } = bloque.servicio;
  return {
    ...reserva,
    fecha: aFechaTexto(bloque.fecha),
    hora_inicio: bloque.hora_inicio,
    hora_fin: bloque.hora_fin,
    servicio,
    lugar,
  };
};

/** Reservas hechas sobre los servicios de la empresa de este usuario. */
const deEmpresa = (usuarioId: number) => ({
  bloque: { servicio: { lugar: { empresa: { usuario_id: usuarioId } } } },
});

@Injectable()
export class SolicitudesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Todas las de la empresa: primero las pendientes, y dentro de cada grupo las más nuevas. */
  async listar(usuarioId: number): Promise<SolicitudDto[]> {
    const reservas = await this.prisma.reserva.findMany({
      where: deEmpresa(usuarioId),
      select: seleccion,
      orderBy: [{ fecha_solicitud: 'desc' }, { id: 'desc' }],
    });
    // El orden es estable: solo adelanta las pendientes.
    return reservas
      .sort(
        (a, b) =>
          Number(b.estado === 'pendiente') - Number(a.estado === 'pendiente'),
      )
      .map(aDto);
  }

  async aceptar(usuarioId: number, id: number): Promise<SolicitudDto> {
    return this.prisma.$transaction(async (tx) => {
      await this.responder(tx, usuarioId, id, { estado: 'aceptada' });
      return aDto(
        await tx.reserva.findUniqueOrThrow({
          where: { id },
          select: seleccion,
        }),
      );
    });
  }

  /** Rechaza y devuelve los cupos al bloque, todo o nada. */
  async rechazar(
    usuarioId: number,
    id: number,
    motivo: string,
  ): Promise<SolicitudDto> {
    return this.prisma.$transaction(async (tx) => {
      await this.responder(tx, usuarioId, id, {
        estado: 'rechazada',
        motivo_rechazo: motivo,
      });
      const reserva = await tx.reserva.findUniqueOrThrow({
        where: { id },
        select: { ...seleccion, bloque_id: true },
      });
      const { bloque_id, ...solicitud } = reserva;
      await this.liberarCupos(tx, bloque_id, solicitud.cantidad_personas);
      return aDto(solicitud);
    });
  }

  /**
   * El cambio exige que siga pendiente en la misma sentencia: dos respuestas
   * simultáneas no pueden pisarse ni devolver los cupos dos veces.
   * Una reserva de otra empresa responde 404, igual que una inexistente.
   */
  private async responder(
    tx: Prisma.TransactionClient,
    usuarioId: number,
    id: number,
    data: { estado: 'aceptada' | 'rechazada'; motivo_rechazo?: string },
  ): Promise<void> {
    const propia = { id, ...deEmpresa(usuarioId) };
    const { count } = await tx.reserva.updateMany({
      where: { ...propia, estado: 'pendiente' },
      data: { ...data, fecha_respuesta: new Date() },
    });
    if (count > 0) return;

    const existe = await tx.reserva.findFirst({
      where: propia,
      select: { id: true },
    });
    if (!existe) throw new NotFoundException('Solicitud no encontrada');
    throw new ConflictException('Esta solicitud ya fue gestionada');
  }

  /** Un bloque cerrado por la empresa recupera los cupos pero sigue cerrado. */
  private async liberarCupos(
    tx: Prisma.TransactionClient,
    bloqueId: number,
    cantidad: number,
  ): Promise<void> {
    const bloque = await tx.bloqueHorario.update({
      where: { id: bloqueId },
      data: { cupos_disponibles: { increment: cantidad } },
      select: { cupos_totales: true, cupos_disponibles: true, estado: true },
    });
    const cupos = Math.min(bloque.cupos_disponibles, bloque.cupos_totales);
    const reabrir = bloque.estado === 'completo' && cupos > 0;
    if (reabrir || cupos !== bloque.cupos_disponibles) {
      await tx.bloqueHorario.update({
        where: { id: bloqueId },
        data: {
          cupos_disponibles: cupos,
          ...(reabrir ? { estado: 'disponible' as const } : {}),
        },
      });
    }
  }
}
