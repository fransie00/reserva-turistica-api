import { Injectable, NotFoundException } from '@nestjs/common';
import {
  aFechaDb,
  aFechaTexto,
  ahoraEnChile,
} from '../common/utils/fecha.util.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  BloqueDisponibleDto,
  BloqueEmpresaDto,
  BloquesDelMesDto,
} from './dto/bloque-response.dto.js';
import type { EstadoPublicacion } from './dto/bloque.dto.js';
import { porComenzar, rangoDelMes } from './reglas.js';

const orden = [
  { fecha: 'asc' },
  { hora_inicio: 'asc' },
  { id: 'asc' },
] as const;

const seleccion = {
  id: true,
  fecha: true,
  hora_inicio: true,
  hora_fin: true,
  cupos_totales: true,
  cupos_disponibles: true,
  estado: true,
  servicio: {
    select: {
      id: true,
      nombre: true,
      lugar: { select: { id: true, nombre: true } },
    },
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
  servicio: {
    id: number;
    nombre: string;
    lugar: { id: number; nombre: string };
  };
}

const aEmpresa = ({
  servicio,
  fecha,
  ...bloque
}: BloqueDb): BloqueEmpresaDto => {
  const { lugar, ...datos } = servicio;
  return { ...bloque, fecha: aFechaTexto(fecha), servicio: datos, lugar };
};

@Injectable()
export class DisponibilidadService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Lo que un cliente puede reservar en un lugar, un mes a la vez.
   * Sin `mes` se entrega el del primer bloque disponible.
   */
  async listarDeLugar(
    lugarId: number,
    mes?: string,
  ): Promise<BloquesDelMesDto<BloqueDisponibleDto>> {
    const lugar = await this.prisma.lugarTuristico.findFirst({
      where: {
        id: lugarId,
        activo: true,
        empresa: { verificada: true, usuario: { activo: true } },
      },
      select: { id: true },
    });
    if (!lugar) throw new NotFoundException('Lugar turístico no encontrado');

    const ahora = ahoraEnChile();
    const reservable = {
      servicio: { lugar_id: lugarId, estado: 'disponible' },
      estado: 'disponible',
      cupos_disponibles: { gt: 0 },
    } as const;

    let elegido = mes;
    if (!elegido) {
      const primero = await this.prisma.bloqueHorario.findFirst({
        where: { ...reservable, ...porComenzar(ahora) },
        orderBy: [...orden],
        select: { fecha: true },
      });
      elegido = (primero ? aFechaTexto(primero.fecha) : ahora.fecha).slice(
        0,
        7,
      );
    }

    const bloques = await this.prisma.bloqueHorario.findMany({
      where: {
        ...reservable,
        AND: [porComenzar(ahora), { fecha: rangoDelMes(elegido) }],
      },
      orderBy: [...orden],
    });

    return {
      mes: elegido,
      bloques: bloques.map((b) => ({
        id: b.id,
        servicio_id: b.servicio_id,
        fecha: aFechaTexto(b.fecha),
        hora_inicio: b.hora_inicio,
        hora_fin: b.hora_fin,
        cupos_disponibles: b.cupos_disponibles,
      })),
    };
  }

  /** Bloques de la propia empresa en un mes, de hoy en adelante. */
  async listarMios(
    usuarioId: number,
    mes?: string,
  ): Promise<BloquesDelMesDto<BloqueEmpresaDto>> {
    const hoy = ahoraEnChile().fecha;
    const elegido = mes ?? hoy.slice(0, 7);
    const { gte, lt } = rangoDelMes(elegido);
    const desde = aFechaDb(hoy) > gte ? aFechaDb(hoy) : gte;

    const bloques = await this.prisma.bloqueHorario.findMany({
      where: {
        servicio: {
          lugar: { activo: true, empresa: { usuario_id: usuarioId } },
        },
        fecha: { gte: desde, lt },
        anulado: false,
      },
      select: seleccion,
      orderBy: [...orden],
    });
    return { mes: elegido, bloques: bloques.map(aEmpresa) };
  }

  /** Cerrar deja de ofrecer el bloque; las reservas ya hechas no se tocan. */
  async cambiarEstado(
    usuarioId: number,
    id: number,
    estado: EstadoPublicacion,
  ): Promise<BloqueEmpresaDto> {
    const propio = {
      id,
      servicio: { lugar: { empresa: { usuario_id: usuarioId } } },
    };
    const actual = await this.prisma.bloqueHorario.findFirst({
      where: { ...propio, anulado: false },
      select: { cupos_disponibles: true },
    });
    if (!actual) throw new NotFoundException('Bloque no encontrado');

    const bloque = await this.prisma.bloqueHorario.update({
      where: { id },
      data: {
        estado:
          estado === 'disponible' && actual.cupos_disponibles === 0
            ? 'completo'
            : estado,
      },
      select: seleccion,
    });
    return aEmpresa(bloque);
  }
}
