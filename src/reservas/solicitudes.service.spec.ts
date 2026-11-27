import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service.js';
import { RechazarSolicitudDto } from './dto/rechazar-solicitud.dto.js';
import { SolicitudesService } from './solicitudes.service.js';

const fila = {
  id: 1,
  estado: 'rechazada',
  cantidad_personas: 2,
  bloque_id: 5,
  bloque: {
    fecha: new Date('2030-01-07T00:00:00Z'),
    hora_inicio: '09:00',
    hora_fin: '11:00',
    servicio: { id: 4, nombre: 'Kayak', lugar: { id: 3, nombre: 'Lago' } },
  },
};

const propia = {
  id: 1,
  bloque: { servicio: { lugar: { empresa: { usuario_id: 9 } } } },
};

const preparar = ({
  cambiadas = 1,
  existe = true,
  bloque = { cupos_totales: 10, cupos_disponibles: 2, estado: 'completo' },
} = {}) => {
  const tx = {
    reserva: {
      updateMany: vi.fn().mockResolvedValue({ count: cambiadas }),
      findFirst: vi.fn().mockResolvedValue(existe ? { id: 1 } : null),
      findUniqueOrThrow: vi.fn().mockResolvedValue(fila),
    },
    bloqueHorario: { update: vi.fn().mockResolvedValue(bloque) },
  };
  const reserva = { findMany: vi.fn().mockResolvedValue([]) };
  const $transaction = vi.fn((fn: (t: typeof tx) => unknown) => fn(tx));
  const service = new SolicitudesService({
    reserva,
    $transaction,
  } as unknown as PrismaService);
  return { tx, reserva, service };
};

describe('SolicitudesService', () => {
  it('lista solo las reservas de la empresa, con las pendientes primero', async () => {
    const { reserva, service } = preparar();
    reserva.findMany.mockResolvedValue([
      { ...fila, id: 3, estado: 'aceptada' },
      { ...fila, id: 2, estado: 'pendiente' },
    ]);
    const lista = await service.listar(9);
    expect(lista.map((s) => s.id)).toEqual([2, 3]);
    expect(reserva.findMany.mock.calls[0][0].where).toEqual({
      bloque: propia.bloque,
    });
  });

  it('acepta solo si es propia y sigue pendiente, sin tocar cupos', async () => {
    const { tx, service } = preparar();
    await service.aceptar(9, 1);
    const [{ where, data }] = tx.reserva.updateMany.mock.calls[0];
    expect(where).toEqual({ ...propia, estado: 'pendiente' });
    expect(data).toMatchObject({ estado: 'aceptada' });
    expect(tx.bloqueHorario.update).not.toHaveBeenCalled();
  });

  it('al rechazar guarda el motivo, libera los cupos y reabre el bloque completo', async () => {
    const { tx, service } = preparar();
    await service.rechazar(9, 1, 'Mal tiempo');
    expect(tx.reserva.updateMany.mock.calls[0][0].data).toMatchObject({
      estado: 'rechazada',
      motivo_rechazo: 'Mal tiempo',
    });
    expect(tx.bloqueHorario.update.mock.calls[0][0].data).toEqual({
      cupos_disponibles: { increment: 2 },
    });
    expect(tx.bloqueHorario.update.mock.calls[1][0].data).toEqual({
      cupos_disponibles: 2,
      estado: 'disponible',
    });
  });

  it('no reabre un bloque que la empresa cerró', async () => {
    const { tx, service } = preparar({
      bloque: { cupos_totales: 10, cupos_disponibles: 4, estado: 'cerrado' },
    });
    await service.rechazar(9, 1, 'Mal tiempo');
    expect(tx.bloqueHorario.update).toHaveBeenCalledTimes(1);
  });

  it('nunca deja más cupos libres que los totales', async () => {
    const { tx, service } = preparar({
      bloque: {
        cupos_totales: 10,
        cupos_disponibles: 12,
        estado: 'disponible',
      },
    });
    await service.rechazar(9, 1, 'Mal tiempo');
    expect(tx.bloqueHorario.update.mock.calls[1][0].data).toEqual({
      cupos_disponibles: 10,
    });
  });

  it.each([
    ['ya fue gestionada', true, 'ya fue gestionada'],
    ['es de otra empresa o no existe', false, 'no encontrada'],
  ])('no modifica una solicitud que %s', async (_caso, existe, mensaje) => {
    const { tx, service } = preparar({ cambiadas: 0, existe });
    await expect(service.aceptar(9, 1)).rejects.toThrow(mensaje);
    await expect(service.rechazar(9, 1, 'x')).rejects.toThrow(mensaje);
    expect(tx.bloqueHorario.update).not.toHaveBeenCalled();
  });

  it.each([undefined, '', '   \n ', 5])(
    'exige un motivo de rechazo (%j)',
    async (motivo) => {
      const body = motivo === undefined ? {} : { motivo };
      const dto = plainToInstance(RechazarSolicitudDto, body);
      const errores = await validate(dto);
      expect(
        errores.flatMap((e) => Object.values(e.constraints ?? {})),
      ).toEqual(['Es obligatorio escribir el motivo del rechazo']);
    },
  );
});
