import type { PrismaService } from '../prisma/prisma.service.js';
import { HorariosService } from './horarios.service.js';

// 2030-01-07 es lunes
const salidas = [
  { dia: 1, horas: ['10:00', '11:00'] },
  { dia: 6, horas: ['09:00'] },
];
const pedido = {
  servicio_id: 4,
  desde: '2030-01-07',
  hasta: '2030-01-13',
  cupos: 20,
};

const crear = (existentes: object[] = []) => {
  const tx = {
    aplicacionHorario: { create: vi.fn().mockResolvedValue({ id: 9 }) },
    bloqueHorario: {
      createMany: vi.fn(({ data }: { data: object[] }) => ({
        count: data.length,
      })),
    },
  };
  const prisma = {
    horario: {
      findFirst: vi.fn().mockResolvedValue({
        salidas,
        servicios: [{ id: 4 }, { id: 5 }, { id: 99 }],
      }),
      create: vi.fn(),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    empresa: { findUniqueOrThrow: vi.fn().mockResolvedValue({ id: 2 }) },
    servicio: {
      count: vi.fn().mockResolvedValue(0),
      findFirst: vi.fn(({ where }: { where: { id: number } }) =>
        where.id === 99
          ? null
          : {
              duracion_minutos: 30,
              lugar: { capacidad: where.id === 5 ? 10 : 30 },
            },
      ),
    },
    bloqueHorario: { findMany: vi.fn().mockResolvedValue(existentes) },
    $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const service = new HorariosService(prisma as unknown as PrismaService);
  return { prisma, tx, service };
};

describe('HorariosService', () => {
  it('genera las salidas de cada día con los cupos y la duración del servicio', async () => {
    const { tx, service } = crear();
    const { resultados } = await service.aplicar(1, 2, { servicios: [pedido] });
    expect(resultados[0]).toMatchObject({ bloques: 3, omitidos_existentes: 0 });
    const { data } = tx.bloqueHorario.createMany.mock.calls[0][0];
    expect(data[0]).toMatchObject({
      hora_inicio: '10:00',
      hora_fin: '10:30',
      cupos_disponibles: 20,
      aplicacion_id: 9,
    });
  });

  it('un servicio con error no impide aplicar los demás', async () => {
    const { tx, service } = crear();
    const { resultados } = await service.aplicar(1, 2, {
      servicios: [
        pedido,
        { ...pedido, servicio_id: 5 },
        { ...pedido, servicio_id: 99 },
      ],
    });
    expect(resultados.map((r) => r.bloques)).toEqual([3, 0, 0]);
    expect(resultados[1].error).toContain('capacidad');
    expect(resultados[2].error).toContain('de tu empresa');
    expect(tx.aplicacionHorario.create).toHaveBeenCalledTimes(1);
  });

  it('no repite salidas ya publicadas y cuenta las de otras horas', async () => {
    const fecha = new Date('2030-01-07T00:00:00Z');
    const { service } = crear([
      { fecha, hora_inicio: '10:00' },
      { fecha, hora_inicio: '15:00' },
    ]);
    const { resultados } = await service.aplicar(1, 2, { servicios: [pedido] });
    expect(resultados[0]).toMatchObject({
      bloques: 2,
      omitidos_existentes: 1,
      otras_salidas: 1,
    });
  });

  it('simular no escribe', async () => {
    const { prisma, service } = crear();
    await expect(
      service.aplicar(1, 2, { servicios: [pedido], simular: true }),
    ).resolves.toMatchObject({ simulado: true, resultados: [{ bloques: 3 }] });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    [{ hasta: '2030-01-06' }, 'anterior'],
    [{ hasta: '2031-06-01' }, 'máximo'],
    [{ desde: '2030-01-08', hasta: '2030-01-09' }, 'no tiene salidas'],
  ])('informa el problema de %o', async (cambio, mensaje) => {
    const { service } = crear();
    const { resultados } = await service.aplicar(1, 2, {
      servicios: [{ ...pedido, ...cambio }],
    });
    expect(resultados[0].error).toContain(mensaje);
  });

  it('no se aplica a un servicio que no tiene asignado', async () => {
    const { tx, service } = crear();
    const { resultados } = await service.aplicar(1, 2, {
      servicios: [{ ...pedido, servicio_id: 6 }],
    });
    expect(resultados[0].error).toContain('no está asignado');
    expect(tx.bloqueHorario.createMany).not.toHaveBeenCalled();
  });

  it('no permite asignar servicios ajenos', async () => {
    const { prisma, service } = crear();
    await expect(
      service.crear(1, { nombre: 'x', servicio_ids: [7], salidas }),
    ).rejects.toThrow('de tu empresa');
    expect(prisma.horario.create).not.toHaveBeenCalled();
  });

  describe('eliminar', () => {
    const preparar = (vigentes: number) => {
      const { prisma, service } = crear();
      const tx = {
        bloqueHorario: { updateMany: vi.fn(), deleteMany: vi.fn() },
        reserva: {
          count: vi.fn().mockResolvedValue(vigentes),
          updateMany: vi.fn(),
        },
        horario: { delete: vi.fn() },
      };
      prisma.$transaction.mockImplementation((fn: (t: never) => unknown) =>
        fn(tx as never),
      );
      return { tx, service };
    };

    it('sin motivo no elimina si hay clientes con reserva', async () => {
      const { tx, service } = preparar(2);
      await expect(service.eliminar(1, 2)).rejects.toThrow('motivo');
      expect(tx.horario.delete).not.toHaveBeenCalled();
    });

    it('anula las salidas, cancela con motivo y borra las que no tienen reservas', async () => {
      const { tx, service } = preparar(2);
      await service.eliminar(1, 2, 'Mantención');
      expect(tx.bloqueHorario.updateMany.mock.calls[0][0].data).toEqual({
        estado: 'cerrado',
        anulado: true,
      });
      expect(tx.reserva.updateMany.mock.calls[0][0].data).toMatchObject({
        estado: 'cancelada',
        motivo_cancelacion: 'Mantención',
      });
      expect(
        tx.bloqueHorario.deleteMany.mock.calls[0][0].where.reservas,
      ).toEqual({ none: {} });
      expect(tx.horario.delete).toHaveBeenCalled();
    });

    it('sin reservas vigentes no exige motivo', async () => {
      const { tx, service } = preparar(0);
      await service.eliminar(1, 2);
      expect(tx.reserva.updateMany).not.toHaveBeenCalled();
      expect(tx.horario.delete).toHaveBeenCalled();
    });
  });

  it('un horario ajeno no se aplica ni se elimina', async () => {
    const { prisma, service } = crear();
    prisma.horario.findFirst.mockResolvedValue(null);
    await expect(
      service.aplicar(1, 2, { servicios: [pedido] }),
    ).rejects.toThrow('no encontrado');
    await expect(service.eliminar(1, 2)).rejects.toThrow('no encontrado');
  });

  it('agrupa por servicio las salidas publicadas sin horario', async () => {
    const bloque = (
      id: number,
      dia: string,
      hora_inicio: string,
      cupos = 20,
    ) => ({
      fecha: new Date(`${dia}T00:00:00Z`),
      hora_inicio,
      cupos_totales: cupos,
      servicio: { id, nombre: `Servicio ${id}` },
    });
    const { prisma, service } = crear([
      bloque(4, '2030-01-07', '11:00'),
      bloque(4, '2030-01-07', '10:00'),
      bloque(4, '2030-01-14', '10:00', 30),
      bloque(5, '2030-01-12', '09:00'),
    ]);
    const grupos = await service.sueltas(1);
    expect(grupos).toHaveLength(2);
    expect(grupos[0]).toEqual({
      servicio: { id: 4, nombre: 'Servicio 4' },
      salidas: [{ dia: 1, horas: ['10:00', '11:00'] }],
      desde: '2030-01-07',
      hasta: '2030-01-14',
      cupos_min: 20,
      cupos_max: 30,
      total: 3,
    });
    expect(prisma.bloqueHorario.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          aplicacion_id: null,
          anulado: false,
        }),
      }),
    );
  });

  it('sin salidas sueltas devuelve una lista vacía', async () => {
    const { service } = crear();
    await expect(service.sueltas(1)).resolves.toEqual([]);
  });

  it('no publica fechas en un servicio pausado', async () => {
    const { prisma, tx, service } = crear();
    prisma.servicio.findFirst.mockReturnValue({
      estado: 'pausado',
      duracion_minutos: 30,
      lugar: { capacidad: 30 },
    } as never);
    const { resultados } = await service.aplicar(1, 2, { servicios: [pedido] });
    expect(resultados[0].error).toContain('pausado');
    expect(tx.aplicacionHorario.create).not.toHaveBeenCalled();
  });

  it('solo asigna servicios activos al crear un horario', async () => {
    const { prisma, service } = crear();
    await expect(
      service.crear(1, { nombre: 'A', servicio_ids: [4], salidas }),
    ).rejects.toThrow('activos');
    expect(prisma.servicio.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        OR: [{ estado: 'disponible' }, { id: { in: [] } }],
      }),
    });
    expect(prisma.horario.create).not.toHaveBeenCalled();
  });
});
