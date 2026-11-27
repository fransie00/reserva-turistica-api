import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { aFechaTexto } from '../common/utils/fecha.util.js';
import { porComenzar } from '../disponibilidad/reglas.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  AlmacenImagenes,
  MAX_IMAGENES,
  type ArchivoSubido,
} from './almacen-imagenes.service.js';
import type {
  ActualizarLugarDto,
  GuardarLugarDto,
} from './dto/guardar-lugar.dto.js';
import type {
  LugarCatalogoDto,
  LugarDetalleDto,
  LugarDto,
  LugarPublicoDto,
} from './dto/lugar-response.dto.js';

const LIMITE_LISTADO = 100;

const incluir = {
  imagenes: { orderBy: { id: 'asc' } },
} as const;

const incluirPublico = {
  ...incluir,
  empresa: { select: { id: true, nombre_comercial: true } },
} as const;

/** Los cancelados no se muestran; los pausados se ven, pero no se pueden reservar. */
const serviciosPublicos = {
  where: { estado: { not: 'cancelado' } },
  orderBy: { nombre: 'asc' },
  select: {
    id: true,
    nombre: true,
    descripcion: true,
    duracion_minutos: true,
    precio: true,
    estado: true,
  },
} as const;

/** Lo que ve un cliente: lugar activo de una empresa aprobada con la cuenta activa. */
const visible = {
  activo: true,
  empresa: { verificada: true, usuario: { activo: true } },
};

interface LugarDb {
  id: number;
  nombre: string;
  descripcion: string;
  direccion: string;
  ciudad: string;
  capacidad: number;
  imagenes: { id: number; archivo: string }[];
}

const aDto = (l: LugarDb): LugarDto => ({
  id: l.id,
  nombre: l.nombre,
  descripcion: l.descripcion,
  direccion: l.direccion,
  ciudad: l.ciudad,
  capacidad: l.capacidad,
  imagenes: l.imagenes.map((i) => ({ id: i.id, url: `/uploads/${i.archivo}` })),
});

const aPublico = (
  l: LugarDb & { empresa: { id: number; nombre_comercial: string } },
): LugarPublicoDto => ({ ...aDto(l), empresa: l.empresa });

/** Datos de la tabla principal, copiados campo a campo. */
const datosDe = (dto: GuardarLugarDto) => ({
  nombre: dto.nombre,
  descripcion: dto.descripcion,
  direccion: dto.direccion,
  ciudad: dto.ciudad,
  capacidad: dto.capacidad,
});

@Injectable()
export class LugaresService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly almacen: AlmacenImagenes,
  ) {}

  async listarPublicos(): Promise<LugarCatalogoDto[]> {
    const lugares = await this.prisma.lugarTuristico.findMany({
      where: visible,
      include: {
        ...incluirPublico,
        // El primer bloque reservable de cada servicio.
        servicios: {
          where: { estado: 'disponible' },
          select: {
            bloques: {
              where: {
                estado: 'disponible',
                cupos_disponibles: { gt: 0 },
                ...porComenzar(),
              },
              orderBy: { fecha: 'asc' },
              take: 1,
              select: { fecha: true },
            },
          },
        },
      },
      orderBy: { creado_en: 'desc' },
      take: LIMITE_LISTADO,
    });
    return lugares.map((l) => {
      const fechas = (l.servicios ?? []).flatMap((s) =>
        s.bloques.map((b) => aFechaTexto(b.fecha)),
      );
      return { ...aPublico(l), proxima_fecha: fechas.sort()[0] ?? null };
    });
  }

  async obtenerPublico(id: number): Promise<LugarDetalleDto> {
    const lugar = await this.prisma.lugarTuristico.findFirst({
      where: { id, ...visible },
      include: { ...incluirPublico, servicios: serviciosPublicos },
    });
    if (!lugar) throw new NotFoundException('Lugar turístico no encontrado');
    return {
      ...aPublico(lugar),
      servicios: lugar.servicios.map((s) => ({
        ...s,
        reservable: s.estado === 'disponible',
      })),
    };
  }

  async listarMios(usuarioId: number): Promise<LugarDto[]> {
    const lugares = await this.prisma.lugarTuristico.findMany({
      where: { activo: true, empresa: { usuario_id: usuarioId } },
      include: incluir,
      orderBy: { creado_en: 'desc' },
    });
    return lugares.map(aDto);
  }

  async obtenerMio(usuarioId: number, id: number): Promise<LugarDto> {
    return aDto(await this.buscarPropio(usuarioId, id));
  }

  async crear(
    usuarioId: number,
    dto: GuardarLugarDto,
    archivos: ArchivoSubido[],
  ): Promise<LugarDto> {
    this.exigirCantidadImagenes(archivos.length);
    const empresa = await this.prisma.empresa.findUniqueOrThrow({
      where: { usuario_id: usuarioId },
      select: { id: true },
    });

    const nombres = await this.almacen.guardar(archivos);
    try {
      const lugar = await this.prisma.lugarTuristico.create({
        data: {
          ...datosDe(dto),
          empresa_id: empresa.id,
          imagenes: { create: nombres.map((archivo) => ({ archivo })) },
        },
        include: incluir,
      });
      return aDto(lugar);
    } catch (error) {
      await this.almacen.borrar(nombres);
      throw error;
    }
  }

  async actualizar(
    usuarioId: number,
    id: number,
    dto: ActualizarLugarDto,
    archivos: ArchivoSubido[],
  ): Promise<LugarDto> {
    const actual = await this.buscarPropio(usuarioId, id);
    // Solo cuentan las imágenes de este lugar: ids ajenos se ignoran.
    const quitadas = actual.imagenes.filter((i) =>
      dto.eliminar_imagenes?.includes(i.id),
    );
    this.exigirCantidadImagenes(
      actual.imagenes.length - quitadas.length + archivos.length,
    );

    const nombres = await this.almacen.guardar(archivos);
    let lugar: LugarDb;
    try {
      lugar = await this.prisma.lugarTuristico.update({
        where: { id },
        data: {
          ...datosDe(dto),
          imagenes: {
            deleteMany: { id: { in: quitadas.map((i) => i.id) } },
            create: nombres.map((archivo) => ({ archivo })),
          },
        },
        include: incluir,
      });
    } catch (error) {
      await this.almacen.borrar(nombres);
      throw error;
    }
    await this.almacen.borrar(quitadas.map((i) => i.archivo));
    return aDto(lugar);
  }

  /** Baja lógica: deja de listarse, pero el registro se conserva. */
  async eliminar(usuarioId: number, id: number): Promise<void> {
    const { count } = await this.prisma.lugarTuristico.updateMany({
      where: { id, activo: true, empresa: { usuario_id: usuarioId } },
      data: { activo: false },
    });
    if (count === 0)
      throw new NotFoundException('Lugar turístico no encontrado');
  }

  /** Un lugar de otra empresa responde 404, igual que uno inexistente. */
  private async buscarPropio(usuarioId: number, id: number) {
    const lugar = await this.prisma.lugarTuristico.findFirst({
      where: { id, activo: true, empresa: { usuario_id: usuarioId } },
      include: incluir,
    });
    if (!lugar) throw new NotFoundException('Lugar turístico no encontrado');
    return lugar;
  }

  private exigirCantidadImagenes(total: number): void {
    if (total < 1) throw new BadRequestException('Agrega al menos una imagen');
    if (total > MAX_IMAGENES) {
      throw new BadRequestException(
        `Máximo ${MAX_IMAGENES} imágenes por lugar`,
      );
    }
  }
}
