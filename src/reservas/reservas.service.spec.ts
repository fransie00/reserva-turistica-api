import type { PrismaService } from '../prisma/prisma.service.js';
import { ReservasService } from './reservas.service.js';

const fila = (estado: string, motivo_rechazo: string | null = null) => ({
  id: 1,
  estado,
  cantidad_personas: 2,
  motivo_rechazo,
  fecha_solicitud: new Date('2026-11-20T12:00:00Z'),
  bloque: {
    fecha: new Date('2026-12-05T00:00:00Z'),
    hora_inicio: '09:00',
    hora_fin: '11:00',
    servicio: {
      id: 4,
      nombre: 'Kayak',
      lugar: { id: 3, nombre: 'Lago', empresa: { nombre_comercial: 'Aventura' } },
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
      motivo_rechazo: null,
      fecha_solicitud: new Date('2026-11-20T12:00:00Z'),
      fecha: '2026-12-05',
      hora_inicio: '09:00',
      hora_fin: '11:00',
      servicio: { id: 4, nombre: 'Kayak' },
      lugar: { id: 3, nombre: 'Lago' },
      empresa: { nombre_comercial: 'Aventura' },
    });
  });

  it('solo expone el motivo de rechazo en reservas rechazadas', async () => {
    const { service } = crear(
      ['rechazada', 'pendiente', 'aceptada', 'cancelada'].map((e) => fila(e, 'Sin cupos')),
    );
    const motivos = (await service.listarMias(7)).map((r) => r.motivo_rechazo);
    expect(motivos).toEqual(['Sin cupos', null, null, null]);
  });
});
