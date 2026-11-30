import type { PrismaService } from '../prisma/prisma.service.js';
import { ReservasService } from './reservas.service.js';

const fila = (estado: string, motivo_rechazo: string | null = null) => ({
  id: 1,
  estado,
  cantidad_personas: 2,
  acompanantes: [{ nombre_completo: 'Ana Soto', rut: '11111111-1' }],
  motivo_rechazo,
  motivo_cancelacion: estado === 'cancelada' ? 'Mal tiempo' : null,
  fecha_solicitud: new Date('2026-11-20T12:00:00Z'),
  bloque: {
    fecha: new Date('2026-12-05T00:00:00Z'),
    hora_inicio: '09:00',
    hora_fin: '11:00',
    servicio: {
      id: 4,
      nombre: 'Kayak',
      lugar: {
        id: 3,
        nombre: 'Lago',
        empresa: {
          nombre_comercial: 'Aventura',
          usuario: { email: 'a@b.cl', telefono: null },
        },
      },
    },
  },
});

const crear = (filas: object[] = []) => {
  const reserva = { findMany: vi.fn().mockResolvedValue(filas) };
  const service = new ReservasService({ reserva } as unknown as PrismaService);
  return { reserva, service };
};

describe('ReservasService', () => {
  it('listarMias filtra por el cliente autenticado', async () => {
    const { reserva, service } = crear();
    await expect(service.listarMias(7)).resolves.toEqual([]);
    expect(reserva.findMany.mock.calls[0][0].where).toEqual({ cliente_id: 7 });
  });

  it('entrega lugar, servicio, fecha, hora y estado', async () => {
    const { service } = crear([fila('pendiente')]);
    const [reserva] = await service.listarMias(7);
    expect(reserva).toEqual({
      id: 1,
      estado: 'pendiente',
      cantidad_personas: 2,
      acompanantes: [{ nombre_completo: 'Ana Soto', rut: '11111111-1' }],
      motivo_rechazo: null,
      motivo_cancelacion: null,
      fecha_solicitud: new Date('2026-11-20T12:00:00Z'),
      fecha: '2026-12-05',
      hora_inicio: '09:00',
      hora_fin: '11:00',
      servicio: { id: 4, nombre: 'Kayak' },
      lugar: { id: 3, nombre: 'Lago' },
      empresa: { nombre_comercial: 'Aventura', contacto: null },
    });
  });

  it('solo expone el motivo de rechazo en reservas rechazadas', async () => {
    const { service } = crear(
      ['rechazada', 'pendiente', 'aceptada', 'cancelada'].map((e) =>
        fila(e, 'Sin cupos'),
      ),
    );
    const motivos = (await service.listarMias(7)).map((r) => r.motivo_rechazo);
    expect(motivos).toEqual(['Sin cupos', null, null, null]);
  });

  it('en una cancelada entrega el motivo y cómo contactar a la empresa', async () => {
    const { service } = crear([fila('cancelada')]);
    const [reserva] = await service.listarMias(7);
    expect(reserva.motivo_cancelacion).toBe('Mal tiempo');
    expect(reserva.empresa.contacto).toEqual({
      email: 'a@b.cl',
      telefono: null,
    });
  });

  describe('crear', () => {
    const bloque = {
      fecha: new Date('2030-01-07T00:00:00Z'),
      hora_inicio: '09:00',
      hora_fin: '11:00',
    };
    const preparar = (
      encontrado: object | null = bloque,
      descontados = 1,
      yaReservados = 0,
    ) => {
      const tx = {
        bloqueHorario: {
          findFirst: vi.fn().mockResolvedValue(encontrado),
          updateMany: vi.fn().mockResolvedValue({ count: descontados }),
        },
        reserva: {
          create: vi.fn().mockResolvedValue(fila('pendiente')),
          aggregate: vi.fn().mockResolvedValue({
            _sum: { cantidad_personas: yaReservados || null },
          }),
        },
      };
      const $transaction = vi.fn((fn: (t: typeof tx) => unknown) => fn(tx));
      const service = new ReservasService({
        $transaction,
      } as unknown as PrismaService);
      return { tx, service };
    };
    const acompanante = { nombre_completo: 'Ana Soto', rut: '11111111-1' };
    const dto = {
      bloque_id: 5,
      cantidad_personas: 2,
      acompanantes: [acompanante],
    };

    it('descuenta cupos y registra la reserva a nombre del cliente', async () => {
      const { tx, service } = preparar();
      await expect(service.crear(7, dto)).resolves.toMatchObject({
        estado: 'pendiente',
      });
      expect(tx.bloqueHorario.updateMany.mock.calls[0][0]).toEqual({
        where: { id: 5, estado: 'disponible', cupos_disponibles: { gte: 2 } },
        data: { cupos_disponibles: { decrement: 2 } },
      });
      expect(tx.reserva.create.mock.calls[0][0].data).toEqual({
        cliente_id: 7,
        bloque_id: 5,
        cantidad_personas: 2,
        notas: null,
        acompanantes: { create: [acompanante] },
      });
    });

    it.each([
      ['no existe o no se ofrece', null],
      ['ya pasó', { ...bloque, fecha: new Date('2020-01-06T00:00:00Z') }],
    ])('rechaza un bloque que %s', async (_caso, encontrado) => {
      const { tx, service } = preparar(encontrado);
      await expect(service.crear(7, dto)).rejects.toThrow(
        'ya no está disponible',
      );
      expect(tx.reserva.create).not.toHaveBeenCalled();
    });

    it.each([
      ['faltan', []],
      ['sobran', [acompanante, acompanante]],
    ])('rechaza si %s acompañantes', async (_caso, acompanantes) => {
      const { tx, service } = preparar();
      await expect(service.crear(7, { ...dto, acompanantes })).rejects.toThrow(
        'cada acompañante',
      );
      expect(tx.bloqueHorario.updateMany).not.toHaveBeenCalled();
    });

    // dto pide 2 cupos: con 3 ya reservados suma 5 y con 4 suma 6.
    it('acepta hasta completar 5 cupos en la misma salida', async () => {
      const { tx, service } = preparar(bloque, 1, 3);
      await service.crear(7, dto);
      expect(tx.reserva.create).toHaveBeenCalled();
      expect(tx.reserva.aggregate.mock.calls[0][0].where).toEqual({
        cliente_id: 7,
        bloque_id: 5,
        estado: { in: ['pendiente', 'aceptada'] },
      });
    });

    it('rechaza si con las reservas anteriores pasa de 5', async () => {
      const { tx, service } = preparar(bloque, 1, 4);
      await expect(service.crear(7, dto)).rejects.toThrow(
        'máximo 5 cupos por salida. Ya tienes 4',
      );
      expect(tx.reserva.create).not.toHaveBeenCalled();
    });

    // El conteo va después de bloquear la fila de la salida: así dos solicitudes a la vez no se cuelan.
    it('cuenta las reservas después de tomar la salida', async () => {
      const { tx, service } = preparar();
      await service.crear(7, dto);
      expect(tx.reserva.aggregate.mock.invocationCallOrder[0]).toBeGreaterThan(
        tx.bloqueHorario.updateMany.mock.invocationCallOrder[0],
      );
    });

    it('rechaza si no alcanzan los cupos', async () => {
      const { tx, service } = preparar(bloque, 0);
      await expect(service.crear(7, dto)).rejects.toThrow('cupos suficientes');
      expect(tx.reserva.create).not.toHaveBeenCalled();
    });
  });
});
