import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import {
  aFechaDb,
  aFechaTexto,
  ahoraEnChile,
  diaSemana,
} from '../common/utils/fecha.util.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  AplicarHorarioDto,
  GuardarHorarioDto,
  ServicioAplicadoDto,
} from './dto/horario.dto.js';
import type {
  AplicacionDto,
  HorarioDto,
  ImpactoDto,
  ResultadoServicioDto,
  ResumenServicioDto,
  SalidasDia,
  SalidasSueltasDto,
} from './dto/horario-response.dto.js';
import { aHora, aMinutos, esFuturo, porComenzar } from './reglas.js';

const MAX_DIAS_RANGO = 366;
const MAX_BLOQUES_POR_SERVICIO = 5000;
const UN_DIA = 86_400_000;
const PRISMA_UNIQUE_VIOLATION = 'P2002';

const servicioPropio = (usuarioId: number) => ({
  estado: { not: 'cancelado' as const },
  lugar: { activo: true, empresa: { usuario_id: usuarioId } },
});

const seleccion = (hoy: Date) =>
  ({
    id: true,
    nombre: true,
    salidas: true,
    servicios: {
      where: { estado: { not: 'cancelado' }, lugar: { activo: true } },
      orderBy: { nombre: 'asc' },
      select: { id: true, nombre: true },
    },
    aplicaciones: {
      where: {
        hasta: { gte: hoy },
        servicio: { estado: { not: 'cancelado' }, lugar: { activo: true } },
      },
      orderBy: [{ desde: 'asc' }, { id: 'asc' }],
      select: {
        desde: true,
        hasta: true,
        cupos: true,
        servicio: { select: { id: true, nombre: true } },
      },
    },
  }) satisfies Prisma.HorarioSelect;

interface HorarioDb {
  id: number;
  nombre: string;
  salidas: unknown;
  servicios: { id: number; nombre: string }[];
  aplicaciones: {
    desde: Date;
    hasta: Date;
    cupos: number;
    servicio: { id: number; nombre: string };
  }[];
}

const aDto = (h: HorarioDb): HorarioDto => ({
  id: h.id,
  nombre: h.nombre,
  salidas: h.salidas as SalidasDia[],
  servicios: h.servicios,
  aplicaciones: h.aplicaciones.map((a) => ({
    ...a,
    desde: aFechaTexto(a.desde),
    hasta: aFechaTexto(a.hasta),
  })),
});

/** Ordenadas, para que se guarden siempre igual. */
const ordenar = (salidas: SalidasDia[]): { dia: number; horas: string[] }[] =>
  [...salidas]
    .sort((a, b) => a.dia - b.dia)
    .map(({ dia, horas }) => ({ dia, horas: [...horas].sort() }));

const nombreRepetido = (error: unknown): never => {
  if ((error as { code?: unknown } | null)?.code === PRISMA_UNIQUE_VIOLATION) {
    throw new ConflictException('Ya tienes un horario con ese nombre');
  }
  throw error;
};

@Injectable()
export class HorariosService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(usuarioId: number): Promise<HorarioDto[]> {
    const horarios = await this.prisma.horario.findMany({
      where: { empresa: { usuario_id: usuarioId } },
      select: seleccion(aFechaDb(ahoraEnChile().fecha)),
      orderBy: { nombre: 'asc' },
    });
    return horarios.map(aDto);
  }

  /**
   * Salidas por comenzar sin horario (publicadas antes de que existieran los horarios),
   * agrupadas por servicio. Las anuladas no cuentan.
   */
  async sueltas(usuarioId: number): Promise<SalidasSueltasDto[]> {
    const bloques = await this.prisma.bloqueHorario.findMany({
      where: {
        aplicacion_id: null,
        anulado: false,
        servicio: servicioPropio(usuarioId),
        ...porComenzar(),
      },
      orderBy: [
        { servicio: { nombre: 'asc' } },
        { servicio_id: 'asc' },
        { fecha: 'asc' },
      ],
      select: {
        fecha: true,
        hora_inicio: true,
        cupos_totales: true,
        servicio: { select: { id: true, nombre: true, estado: true } },
      },
    });

    const porServicio = new Map<number, typeof bloques>();
    for (const bloque of bloques) {
      const grupo = porServicio.get(bloque.servicio.id);
      if (grupo) grupo.push(bloque);
      else porServicio.set(bloque.servicio.id, [bloque]);
    }

    return [...porServicio.values()].map((grupo) => {
      const horasPorDia = new Map<number, Set<string>>();
      for (const { fecha, hora_inicio } of grupo) {
        const dia = diaSemana(fecha);
        horasPorDia.set(
          dia,
          (horasPorDia.get(dia) ?? new Set()).add(hora_inicio),
        );
      }
      const cupos = grupo.map((b) => b.cupos_totales);
      return {
        servicio: grupo[0].servicio,
        salidas: ordenar(
          [...horasPorDia].map(([dia, horas]) => ({ dia, horas: [...horas] })),
        ),
        desde: aFechaTexto(grupo[0].fecha),
        hasta: aFechaTexto(grupo[grupo.length - 1].fecha),
        cupos_min: Math.min(...cupos),
        cupos_max: Math.max(...cupos),
        total: grupo.length,
      };
    });
  }

  async crear(usuarioId: number, dto: GuardarHorarioDto): Promise<HorarioDto> {
    const empresa = await this.prisma.empresa.findUniqueOrThrow({
      where: { usuario_id: usuarioId },
      select: { id: true },
    });
    const servicios = await this.serviciosPropios(usuarioId, dto.servicio_ids);
    try {
      const horario = await this.prisma.horario.create({
        data: {
          empresa_id: empresa.id,
          nombre: dto.nombre,
          salidas: ordenar(dto.salidas),
          servicios: { connect: servicios },
        },
        select: seleccion(aFechaDb(ahoraEnChile().fecha)),
      });
      return aDto(horario);
    } catch (error) {
      return nombreRepetido(error);
    }
  }

  /** No toca los bloques ya publicados: solo cambia las próximas aplicaciones. */
  async actualizar(
    usuarioId: number,
    id: number,
    dto: GuardarHorarioDto,
  ): Promise<HorarioDto> {
    const actual = await this.buscarPropio(usuarioId, id);
    const servicios = await this.serviciosPropios(
      usuarioId,
      dto.servicio_ids,
      actual.servicios.map((s) => s.id),
    );
    try {
      const horario = await this.prisma.horario.update({
        where: { id },
        data: {
          nombre: dto.nombre,
          salidas: ordenar(dto.salidas),
          servicios: { set: servicios },
        },
        select: seleccion(aFechaDb(ahoraEnChile().fecha)),
      });
      return aDto(horario);
    } catch (error) {
      return nombreRepetido(error);
    }
  }

  async impacto(usuarioId: number, id: number): Promise<ImpactoDto> {
    const horario = await this.prisma.horario.findFirst({
      where: { id, empresa: { usuario_id: usuarioId } },
      select: { nombre: true },
    });
    if (!horario) throw new NotFoundException('Horario no encontrado');

    const bloques = await this.prisma.bloqueHorario.findMany({
      where: { aplicacion: { horario_id: id }, ...porComenzar() },
      orderBy: [{ fecha: 'asc' }, { hora_inicio: 'asc' }],
      select: {
        fecha: true,
        hora_inicio: true,
        servicio: { select: { nombre: true } },
        reservas: {
          select: {
            id: true,
            estado: true,
            cantidad_personas: true,
            cliente: {
              select: { nombre_completo: true, email: true, telefono: true },
            },
          },
        },
      },
    });
    const conHistorial = bloques.filter((b) => b.reservas.length > 0).length;

    return {
      nombre: horario.nombre,
      salidas_a_eliminar: bloques.length - conHistorial,
      salidas_a_anular: conHistorial,
      reservas: bloques.flatMap((b) =>
        b.reservas.flatMap(({ estado, ...r }) =>
          estado === 'pendiente' || estado === 'aceptada'
            ? [
                {
                  ...r,
                  estado,
                  fecha: aFechaTexto(b.fecha),
                  hora_inicio: b.hora_inicio,
                  servicio: b.servicio.nombre,
                },
              ]
            : [],
        ),
      ),
    };
  }

  /**
   * Elimina el horario y retira sus salidas futuras: las que no tienen reservas se borran; las
   * demás se anulan y sus reservas vigentes quedan canceladas con el motivo. Las pasadas no se
   * tocan y nunca se borra una reserva.
   */
  async eliminar(
    usuarioId: number,
    id: number,
    motivo?: string,
  ): Promise<void> {
    await this.buscarPropio(usuarioId, id);
    const futuros = { aplicacion: { horario_id: id }, ...porComenzar() };

    await this.prisma.$transaction(async (tx) => {
      // Primero se cierran: una reserva simultánea ya no puede entrar (exige `disponible`).
      await tx.bloqueHorario.updateMany({
        where: futuros,
        data: { estado: 'cerrado', anulado: true },
      });

      const vigentes = {
        bloque: futuros,
        estado: { in: ['pendiente' as const, 'aceptada' as const] },
      };
      if ((await tx.reserva.count({ where: vigentes })) > 0) {
        // Al lanzar, la transacción se deshace y nada queda cerrado.
        if (!motivo) {
          throw new BadRequestException(
            'Escribe el motivo: hay clientes con reserva',
          );
        }
        await tx.reserva.updateMany({
          where: vigentes,
          data: {
            estado: 'cancelada',
            motivo_cancelacion: motivo,
            fecha_respuesta: new Date(),
          },
        });
      }

      await tx.bloqueHorario.deleteMany({
        where: { ...futuros, reservas: { none: {} } },
      });
      await tx.horario.delete({ where: { id } });
    });
  }

  /**
   * Genera los bloques del horario para cada servicio, con sus fechas y cupos. Cada servicio es
   * independiente: si uno tiene un error, los demás se aplican igual.
   */
  async aplicar(
    usuarioId: number,
    id: number,
    dto: AplicarHorarioDto,
  ): Promise<AplicacionDto> {
    const horario = await this.buscarPropio(usuarioId, id);
    const salidas = horario.salidas as unknown as SalidasDia[];
    const asignados = new Set(horario.servicios.map((s) => s.id));
    const simulado = dto.simular === true;

    const resultados: ResultadoServicioDto[] = [];
    for (const pedido of dto.servicios) {
      try {
        if (!asignados.has(pedido.servicio_id)) {
          throw new BadRequestException(
            'Este horario no está asignado a ese servicio',
          );
        }
        resultados.push(
          await this.aplicarAServicio(usuarioId, id, salidas, pedido, simulado),
        );
      } catch (error) {
        if (!(error instanceof BadRequestException)) throw error;
        resultados.push({
          servicio_id: pedido.servicio_id,
          error: error.message,
          bloques: 0,
          omitidos_existentes: 0,
          omitidos_pasados: 0,
          otras_salidas: 0,
        });
      }
    }
    return { resultados, simulado };
  }

  async resumen(usuarioId: number): Promise<ResumenServicioDto[]> {
    const hoy = aFechaDb(ahoraEnChile().fecha);
    const servicios = await this.prisma.servicio.findMany({
      where: servicioPropio(usuarioId),
      orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        nombre: true,
        estado: true,
        duracion_minutos: true,
        lugar: { select: { id: true, nombre: true, capacidad: true } },
        aplicaciones: {
          orderBy: { id: 'desc' },
          select: {
            cupos: true,
            hasta: true,
            horario: { select: { id: true, nombre: true } },
          },
        },
      },
    });
    const bloques = await this.prisma.bloqueHorario.groupBy({
      by: ['servicio_id'],
      where: {
        servicio_id: { in: servicios.map((s) => s.id) },
        fecha: { gte: hoy },
        estado: { not: 'cerrado' },
      },
      _count: { _all: true },
      _max: { fecha: true },
    });

    return servicios.map(({ aplicaciones, ...servicio }) => {
      const publicados = bloques.find((b) => b.servicio_id === servicio.id);
      const vigentes = aplicaciones.filter((a) => a.hasta >= hoy);
      return {
        ...servicio,
        horarios: [
          ...new Map(vigentes.map((a) => [a.horario.id, a.horario])).values(),
        ],
        cupos: aplicaciones[0]?.cupos ?? null,
        hasta: publicados?._max.fecha
          ? aFechaTexto(publicados._max.fecha)
          : null,
        proximos: publicados?._count._all ?? 0,
      };
    });
  }

  /** Solo se asignan servicios activos; uno pausado que ya estaba asignado se conserva. */
  private async serviciosPropios(
    usuarioId: number,
    ids: number[],
    asignados: number[] = [],
  ) {
    const count = await this.prisma.servicio.count({
      where: {
        id: { in: ids },
        ...servicioPropio(usuarioId),
        OR: [{ estado: 'disponible' }, { id: { in: asignados } }],
      },
    });
    if (count !== ids.length) {
      throw new BadRequestException(
        'Selecciona servicios activos de tu empresa',
      );
    }
    return ids.map((id) => ({ id }));
  }

  private async aplicarAServicio(
    usuarioId: number,
    horarioId: number,
    salidas: SalidasDia[],
    pedido: ServicioAplicadoDto,
    simulado: boolean,
  ): Promise<ResultadoServicioDto> {
    const { servicio_id, cupos } = pedido;
    const desde = aFechaDb(pedido.desde);
    const hasta = aFechaDb(pedido.hasta);
    if (hasta < desde) {
      throw new BadRequestException(
        'La fecha de término no puede ser anterior a la de inicio',
      );
    }
    if ((hasta.getTime() - desde.getTime()) / UN_DIA + 1 > MAX_DIAS_RANGO) {
      throw new BadRequestException(
        `Aplica como máximo ${MAX_DIAS_RANGO} días a la vez`,
      );
    }

    const servicio = await this.prisma.servicio.findFirst({
      where: { id: servicio_id, ...servicioPropio(usuarioId) },
      select: {
        estado: true,
        duracion_minutos: true,
        lugar: { select: { capacidad: true } },
      },
    });
    if (!servicio)
      throw new BadRequestException('Ese servicio no es de tu empresa');
    if (servicio.estado === 'pausado') {
      throw new BadRequestException(
        'El servicio está pausado: actívalo para publicar fechas',
      );
    }
    if (cupos > servicio.lugar.capacidad) {
      throw new BadRequestException(
        `Los cupos no pueden superar la capacidad del lugar (${servicio.lugar.capacidad})`,
      );
    }

    const existentes = await this.prisma.bloqueHorario.findMany({
      where: { servicio_id, fecha: { gte: desde, lte: hasta } },
      select: { id: true, fecha: true, hora_inicio: true, anulado: true },
    });
    const clave = (fecha: Date, hora: string) =>
      `${aFechaTexto(fecha)}|${hora}`;
    const publicados = new Set(
      existentes
        .filter((b) => !b.anulado)
        .map((b) => clave(b.fecha, b.hora_inicio)),
    );
    // Una salida anulada ocupa su fecha y hora: volver a publicarla la reactiva.
    const anulados = new Map(
      existentes
        .filter((b) => b.anulado)
        .map((b) => [clave(b.fecha, b.hora_inicio), b.id]),
    );
    const reactivar: { id: number; hora_fin: string }[] = [];

    const ahora = ahoraEnChile();
    const nuevos: Prisma.BloqueHorarioCreateManyInput[] = [];
    let total = 0;
    let pasados = 0;
    let repetidos = 0;
    for (let t = desde.getTime(); t <= hasta.getTime(); t += UN_DIA) {
      const fecha = new Date(t);
      for (const hora_inicio of salidas.find((s) => s.dia === diaSemana(fecha))
        ?.horas ?? []) {
        total++;
        const fin = aMinutos(hora_inicio) + servicio.duracion_minutos;
        if (fin >= 24 * 60) {
          throw new BadRequestException(
            `La salida de las ${hora_inicio} terminaría después de medianoche`,
          );
        }
        if (!esFuturo({ fecha, hora_inicio }, ahora)) pasados++;
        else if (publicados.has(clave(fecha, hora_inicio))) repetidos++;
        else if (anulados.has(clave(fecha, hora_inicio))) {
          reactivar.push({
            id: anulados.get(clave(fecha, hora_inicio))!,
            hora_fin: aHora(fin),
          });
        } else {
          nuevos.push({
            servicio_id,
            fecha,
            hora_inicio,
            hora_fin: aHora(fin),
            cupos_totales: cupos,
            cupos_disponibles: cupos,
          });
        }
      }
    }
    if (total === 0) {
      throw new BadRequestException(
        'El horario no tiene salidas en los días de ese rango',
      );
    }
    if (total > MAX_BLOQUES_POR_SERVICIO) {
      throw new BadRequestException(
        `Son ${total} bloques; el máximo por vez es ${MAX_BLOQUES_POR_SERVICIO}. Acorta el rango.`,
      );
    }

    let bloques = nuevos.length + reactivar.length;
    if (!simulado && bloques > 0) {
      bloques = await this.prisma.$transaction(async (tx) => {
        const aplicacion = await tx.aplicacionHorario.create({
          data: { horario_id: horarioId, servicio_id, desde, hasta, cupos },
          select: { id: true },
        });
        // skipDuplicates: si otra pestaña publicó lo mismo entretanto, no falla.
        const { count } = await tx.bloqueHorario.createMany({
          data: nuevos.map((b) => ({ ...b, aplicacion_id: aplicacion.id })),
          skipDuplicates: true,
        });
        for (const { id, hora_fin } of reactivar) {
          // Sus reservas anteriores quedaron canceladas: vuelve con todos los cupos.
          await tx.bloqueHorario.update({
            where: { id },
            data: {
              hora_fin,
              cupos_totales: cupos,
              cupos_disponibles: cupos,
              estado: 'disponible',
              anulado: false,
              aplicacion_id: aplicacion.id,
            },
          });
        }
        return count + reactivar.length;
      });
    }

    return {
      servicio_id,
      bloques,
      omitidos_existentes:
        repetidos + (nuevos.length + reactivar.length - bloques),
      omitidos_pasados: pasados,
      otras_salidas: existentes.filter((b) => !b.anulado).length - repetidos,
    };
  }

  /** Un horario de otra empresa responde 404, igual que uno inexistente. */
  private async buscarPropio(usuarioId: number, id: number) {
    const horario = await this.prisma.horario.findFirst({
      where: { id, empresa: { usuario_id: usuarioId } },
      select: { salidas: true, servicios: { select: { id: true } } },
    });
    if (!horario) throw new NotFoundException('Horario no encontrado');
    return horario;
  }
}
