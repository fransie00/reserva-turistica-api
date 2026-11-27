import { ahoraEnChile } from '../common/utils/fecha.util.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { DisponibilidadService } from './disponibilidad.service.js';

const crear = () => {
  const prisma = {
    lugarTuristico: { findFirst: vi.fn().mockResolvedValue({ id: 3 }) },
    bloqueHorario: {
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
    },
  };
  const service = new DisponibilidadService(prisma as unknown as PrismaService);
  return { prisma, service };
};

describe('DisponibilidadService', () => {
  it('listarDeLugar responde 404 si el lugar no es visible', async () => {
    const { prisma, service } = crear();
    prisma.lugarTuristico.findFirst.mockResolvedValue(null);
    await expect(service.listarDeLugar(3)).rejects.toThrow('no encontrado');
  });

  it('listarDeLugar sin mes usa el del primer bloque disponible', async () => {
    const { prisma, service } = crear();
    prisma.bloqueHorario.findFirst.mockResolvedValue({
      fecha: new Date('2030-03-05T00:00:00Z'),
    });
    await expect(service.listarDeLugar(3)).resolves.toEqual({
      mes: '2030-03',
      bloques: [],
    });
  });

  it('"hoy" se calcula en hora de Chile, no en UTC', () => {
    expect(ahoraEnChile(new Date('2026-11-27T01:30:00Z'))).toEqual({
      fecha: '2026-11-26',
      hora: '22:30',
    });
  });
});
