import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { aFechaDb, aFechaTexto, ahoraEnChile } from '../common/utils/fecha.util.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { BloqueDisponibleDto, BloqueEmpresaDto } from './dto/bloque-response.dto.js';
import type { EstadoPublicacion, PublicarBloqueDto } from './dto/publicar-bloque.dto.js';
import { dentroDelHorario, esFuturo } from './reglas.js';

const PRISMA_UNIQUE_VIOLATION = 'P2002';
const LIMITE_LISTADO = 500;

const orden = [{ fecha: 'asc' }, { hora_inicio: 'asc' }, { id: 'asc' }] as const;

const seleccion = {
  id: true,
  fecha: true,
  hora_inicio: true,
  hora_fin: true,
  cupos_totales: true,
  cupos_disponibles: true,
  estado: true,
  servicio: {
    select: { id: true, nombre: true, lugar: { select: { id: true, nombre: true } } },
  },
} as const;

interface BloqueDb {
  id: number;
  fecha: Date;
  hora_inicio: string;
  hora_fin: string;
  cupos_totales: number;
  cupos_disponibles: number;
  estado: BloqueEmpresaDto['estado'];
  servicio: { id: number; nombre: string; lugar: { id: number; nombre: string } };
}

const aEmpresa = ({ servicio, fecha, ...bloque }: BloqueDb): BloqueEmpresaDto => {
  const { lugar, ...datos } = servicio;
  return { ...bloque, fecha: aFechaTexto(fecha), servicio: datos, lugar };
};

@Injectable()
export class DisponibilidadService {
  constructor(private readonly prisma: PrismaService) {}

  /** Lo que un cliente puede reservar en un lugar visible del catálogo. */
  async listarDeLugar(lugarId: number): Promise<BloqueDisponibleDto[]> {
    const lugar = await this.prisma.lugarTuristico.findFirst({
      where: { id: lugarId, activo: true, empresa: { verificada: true, usuario: { activo: true } } },
      select: { horarios: true },
    });
    if (!lugar) throw new NotFoundException('Lugar turístico no encontrado');

    const bloques = await this.prisma.bloqueHorario.findMany({
      where: {
        servicio: { lugar_id: lugarId, estado: 'disponible' },
        estado: 'disponible',
        cupos_disponibles: { gt: 0 },
        fecha: { gte: aFechaDb(ahoraEnChile().fecha) },
      },
      orderBy: [...orden],
      take: LIMITE_LISTADO,
    });

    // El horario del lugar puede haber cambiado después de publicar el bloque.
    return bloques
      .filter((b) => esFuturo(b) && dentroDelHorario(b, lugar.horarios))
      .map((b) => ({
        id: b.id,
        servicio_id: b.servicio_id,
        fecha: aFechaTexto(b.fecha),
        hora_inicio: b.hora_inicio,
        hora_fin: b.hora_fin,
        cupos_disponibles: b.cupos_disponibles,
      }));
  }

  /** Bloques de hoy en adelante de la propia empresa. */
  async listarMios(usuarioId: number): Promise<BloqueEmpresaDto[]> {
    const bloques = await this.prisma.bloqueHorario.findMany({
      where: {
        servicio: { lugar: { activo: true, empresa: { usuario_id: usuarioId } } },
        fecha: { gte: aFechaDb(ahoraEnChile().fecha) },
      },
      select: seleccion,
      orderBy: [...orden],
      take: LIMITE_LISTADO,
    });
    return bloques.map(aEmpresa);
  }

  async publicar(usuarioId: number, dto: PublicarBloqueDto): Promise<BloqueEmpresaDto> {
    const servicio = await this.prisma.servicio.findFirst({
      where: {
        id: dto.servicio_id,
        estado: { not: 'cancelado' },
        lugar: { activo: true, empresa: { usuario_id: usuarioId } },
      },
      select: { lugar: { select: { capacidad: true, horarios: true } } },
    });
    if (!servicio) throw new BadRequestException('Selecciona un servicio de tu empresa');

    const tramo = {
      fecha: aFechaDb(dto.fecha),
      hora_inicio: dto.hora_inicio,
      hora_fin: dto.hora_fin,
    };
    if (tramo.hora_fin <= tramo.hora_inicio) {
      throw new BadRequestException('La hora de término debe ser posterior a la de inicio');
    }
    if (!esFuturo(tramo)) {
      throw new BadRequestException('El bloque debe ser en una fecha y hora futuras');
    }
    if (!dentroDelHorario(tramo, servicio.lugar.horarios)) {
      throw new BadRequestException('El bloque debe estar dentro del horario de atención del lugar');
    }
    if (dto.cupos > servicio.lugar.capacidad) {
      throw new BadRequestException(
        `Los cupos no pueden superar la capacidad del lugar (${servicio.lugar.capacidad})`,
      );
    }

    try {
      const bloque = await this.prisma.bloqueHorario.create({
        data: {
          ...tramo,
          servicio_id: dto.servicio_id,
          cupos_totales: dto.cupos,
          cupos_disponibles: dto.cupos,
        },
        select: seleccion,
      });
      return aEmpresa(bloque);
    } catch (error) {
      if ((error as { code?: unknown } | null)?.code === PRISMA_UNIQUE_VIOLATION) {
        throw new ConflictException('Ese servicio ya tiene un bloque en esa fecha y hora');
      }
      throw error;
    }
  }

  /** Cerrar deja de ofrecer el bloque; las reservas ya hechas no se tocan. */
  async cambiarEstado(
    usuarioId: number,
    id: number,
    estado: EstadoPublicacion,
  ): Promise<BloqueEmpresaDto> {
    const propio = { id, servicio: { lugar: { empresa: { usuario_id: usuarioId } } } };
    const actual = await this.prisma.bloqueHorario.findFirst({
      where: propio,
      select: { cupos_disponibles: true },
    });
    if (!actual) throw new NotFoundException('Bloque no encontrado');

    const bloque = await this.prisma.bloqueHorario.update({
      where: { id },
      data: {
        estado: estado === 'disponible' && actual.cupos_disponibles === 0 ? 'completo' : estado,
      },
      select: seleccion,
    });
    return aEmpresa(bloque);
  }
}
