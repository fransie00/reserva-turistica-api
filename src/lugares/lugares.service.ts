import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { diaSemana } from '../common/utils/fecha.util.js';
import { normalizar } from '../common/utils/texto.util.js';
import { porComenzar } from '../disponibilidad/reglas.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  AlmacenImagenes,
  MAX_IMAGENES,
  type ArchivoSubido,
} from './almacen-imagenes.service.js';
import type { FiltroCatalogoDto } from './dto/filtro-catalogo.dto.js';
import type {
  ActualizarLugarDto,
  GuardarLugarDto,
} from './dto/guardar-lugar.dto.js';
import type { LugarDetalleDto, LugarDto } from './dto/lugar-response.dto.js';

const LIMITE_LISTADO = 100;

const incluir = {
  imagenes: { orderBy: { id: 'asc' } },
} as const;

/** Lo que ve un cliente: lugar activo de una empresa aprobada con la cuenta activa. */
const visible = {
  activo: true,
  empresa: { verificada: true, usuario: { activo: true } },
};

/** Lugar con su empresa y sus servicios activos: los pausados y cancelados no salen. */
const incluirPublico = () => ({
  ...incluir,
  empresa: {
    select: {
      id: true,
      nombre_comercial: true,
      usuario: { select: { email: true, telefono: true } },
    },
  },
  servicios: {
    where: { estado: 'disponible' as const },
    orderBy: { nombre: 'asc' as const },
    select: {
      id: true,
      nombre: true,
      tipo: true,
      descripcion: true,
      duracion_minutos: true,
      precio: true,
      // Salidas reservables: de ellas sale el horario.
      bloques: {
        where: {
          estado: 'disponible' as const,
          cupos_disponibles: { gt: 0 },
          ...porComenzar(),
        },
        select: { fecha: true, hora_inicio: true },
      },
    },
  },
});

interface LugarDb {
  id: number;
  nombre: string;
  descripcion: string;
  direccion: string;
  ciudad: string;
  capacidad: number;
  telefono: string | null;
  imagenes: { id: number; archivo: string }[];
}

const aDto = (l: LugarDb): LugarDto => ({
  id: l.id,
  nombre: l.nombre,
  descripcion: l.descripcion,
  direccion: l.direccion,
  ciudad: l.ciudad,
  capacidad: l.capacidad,
  telefono: l.telefono,
  imagenes: l.imagenes.map((i) => ({ id: i.id, url: `/uploads/${i.archivo}` })),
});

interface Salida {
  fecha: Date;
  hora_inicio: string;
}

/** Resume las salidas como horario semanal: días en orden y sus horas sin repetir. */
const aHorario = (salidas: Salida[]) => {
  const dias = new Map<number, Set<string>>();
  for (const { fecha, hora_inicio } of salidas) {
    const dia = diaSemana(fecha);
    dias.set(dia, (dias.get(dia) ?? new Set()).add(hora_inicio));
  }
  return [...dias]
    .sort(([x], [y]) => x - y)
    .map(([dia, horas]) => ({ dia, horas: [...horas].sort() }));
};

interface LugarPublicoDb extends LugarDb {
  empresa: {
    id: number;
    nombre_comercial: string;
    usuario: { email: string; telefono: string | null };
  };
  servicios: {
    id: number;
    nombre: string;
    tipo: string | null;
    descripcion: string;
    duracion_minutos: number;
    precio: number;
    bloques: Salida[];
  }[];
}

const aPublico = ({
  empresa,
  servicios,
  ...lugar
}: LugarPublicoDb): LugarDetalleDto => ({
  ...aDto(lugar),
  empresa: {
    id: empresa.id,
    nombre_comercial: empresa.nombre_comercial,
    contacto: {
      email: empresa.usuario.email,
      telefono: lugar.telefono ?? empresa.usuario.telefono,
    },
  },
  servicios: servicios.map(({ bloques, ...servicio }) => ({
    ...servicio,
    horario: aHorario(bloques),
  })),
});

/** ¿El servicio cumple la categoría y la palabra clave pedidas? */
const coincidencia = ({ tipo, buscar }: FiltroCatalogoDto) => {
  const categoria = normalizar(tipo ?? '');
  const clave = normalizar(buscar ?? '');
  return (s: {
    nombre: string;
    tipo: string | null;
    descripcion: string;
  }): boolean =>
    (!categoria || normalizar(s.tipo ?? '') === categoria) &&
    (!clave ||
      [s.nombre, s.tipo ?? '', s.descripcion].some((t) =>
        normalizar(t).includes(clave),
      ));
};

/** Datos de la tabla principal, copiados campo a campo. */
const datosDe = (dto: GuardarLugarDto) => ({
  nombre: dto.nombre,
  descripcion: dto.descripcion,
  direccion: dto.direccion,
  ciudad: dto.ciudad,
  capacidad: dto.capacidad,
  telefono: dto.telefono,
});

@Injectable()
export class LugaresService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly almacen: AlmacenImagenes,
  ) {}

  /**
   * Catálogo. Con `tipo` o `buscar` solo salen los servicios que coinciden
   * y los lugares que tienen al menos uno.
   */
  async listarPublicos(
    filtro: FiltroCatalogoDto = {},
  ): Promise<LugarDetalleDto[]> {
    const where = filtro.empresa
      ? { ...visible, empresa_id: filtro.empresa }
      : visible;
    const porServicio = Boolean(
      normalizar(filtro.tipo ?? '') || normalizar(filtro.buscar ?? ''),
    );
    const coincide = coincidencia(filtro);

    // La comparación sin tildes se hace aquí: primero se eligen los lugares
    // con lo mínimo, para que el límite se aplique sobre las coincidencias.
    let ids: number[] | undefined;
    if (porServicio) {
      const candidatos = await this.prisma.lugarTuristico.findMany({
        where,
        select: {
          id: true,
          servicios: {
            where: { estado: 'disponible' },
            select: { nombre: true, tipo: true, descripcion: true },
          },
        },
        orderBy: { creado_en: 'desc' },
      });
      ids = candidatos
        .filter((l) => l.servicios.some(coincide))
        .slice(0, LIMITE_LISTADO)
        .map((l) => l.id);
    }

    const lugares = await this.prisma.lugarTuristico.findMany({
      where: ids ? { ...where, id: { in: ids } } : where,
      include: incluirPublico(),
      orderBy: { creado_en: 'desc' },
      take: LIMITE_LISTADO,
    });
    return lugares.map((l) =>
      aPublico({ ...l, servicios: l.servicios.filter(coincide) }),
    );
  }

  /** Tipos de los servicios que hoy se ven en el catálogo, sin repetir. */
  async listarTipos(): Promise<string[]> {
    const servicios = await this.prisma.servicio.findMany({
      where: { estado: 'disponible', tipo: { not: null }, lugar: visible },
      select: { tipo: true },
      distinct: ['tipo'],
      orderBy: { tipo: 'asc' },
    });
    return servicios.flatMap((s) => (s.tipo ? [s.tipo] : []));
  }

  async obtenerPublico(id: number): Promise<LugarDetalleDto> {
    const lugar = await this.prisma.lugarTuristico.findFirst({
      where: { id, ...visible },
      include: incluirPublico(),
    });
    if (!lugar) throw new NotFoundException('Lugar turístico no encontrado');
    return aPublico(lugar);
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
