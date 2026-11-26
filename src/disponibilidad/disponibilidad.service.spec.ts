import { ahoraEnChile } from '../common/utils/fecha.util.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { DisponibilidadService } from './disponibilidad.service.js';

// 2030-01-07 es lunes
const horarios = [{ dia: 1, apertura: '09:00', cierre: '18:00' }];
const bloque = (id: number, fecha: string, hora_inicio = '10:00', hora_fin = '12:00') => ({
  id,
  servicio_id: 4,
  fecha: new Date(`${fecha}T00:00:00Z`),
  hora_inicio,
  hora_fin,
  cupos_disponibles: 3,
});

const crear = (bloques: object[] = []) => {
  const prisma = {
    lugarTuristico: { findFirst: vi.fn().mockResolvedValue({ horarios }) },
    servicio: { findFirst: vi.fn().mockResolvedValue({ lugar: { capacidad: 10, horarios } }) },
    bloqueHorario: { findMany: vi.fn().mockResolvedValue(bloques), create: vi.fn() },
  };
  const service = new DisponibilidadService(prisma as unknown as PrismaService);
  return { prisma, service };
};

describe('DisponibilidadService', () => {
  it('listarDeLugar descarta bloques pasados, en días cerrados o fuera de horario', async () => {
    const { service } = crear([
      bloque(1, '2030-01-07'),
      bloque(2, '2020-01-06'),
      bloque(3, '2030-01-08'),
      bloque(4, '2030-01-07', '17:00', '19:00'),
    ]);
    expect((await service.listarDeLugar(3)).map((b) => b.id)).toEqual([1]);
  });

  it('listarDeLugar responde 404 si el lugar no es visible', async () => {
    const { prisma, service } = crear();
    prisma.lugarTuristico.findFirst.mockResolvedValue(null);
    await expect(service.listarDeLugar(3)).rejects.toThrow('no encontrado');
  });

  it.each([
    [{ fecha: '2020-01-06' }, 'futuras'],
    [{ fecha: '2030-01-08' }, 'horario de atención'],
    [{ hora_inicio: '08:00' }, 'horario de atención'],
    [{ hora_fin: '10:00' }, 'posterior'],
    [{ cupos: 11 }, 'capacidad'],
  ])('publicar rechaza %o', async (cambio, mensaje) => {
    const { prisma, service } = crear();
    const dto = {
      servicio_id: 4,
      fecha: '2030-01-07',
      hora_inicio: '10:00',
      hora_fin: '12:00',
      cupos: 5,
      ...cambio,
    };
    await expect(service.publicar(1, dto)).rejects.toThrow(mensaje);
    expect(prisma.bloqueHorario.create).not.toHaveBeenCalled();
  });

  it('"hoy" se calcula en hora de Chile, no en UTC', () => {
    expect(ahoraEnChile(new Date('2026-11-27T01:30:00Z'))).toEqual({
      fecha: '2026-11-26',
      hora: '22:30',
    });
  });
});
