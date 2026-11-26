import 'reflect-metadata';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AlmacenImagenes } from './almacen-imagenes.service.js';
import { LugaresService } from './lugares.service.js';

const dto = {
  nombre: 'Mirador', descripcion: 'Vista', direccion: 'Camino 1', ciudad: 'Pucón', capacidad: 10,
  horarios: [{ dia: 1, apertura: '09:00', cierre: '18:00' }],
};
const foto = { buffer: Buffer.from('x') };
const fila = { id: 3, ...dto, imagenes: [{ id: 7, archivo: 'a.jpg' }] };

const crear = () => {
  const lugarTuristico = {
    findMany: vi.fn().mockResolvedValue([]), findFirst: vi.fn(), create: vi.fn(),
    update: vi.fn(), updateMany: vi.fn(),
  };
  const empresa = { findUniqueOrThrow: vi.fn().mockResolvedValue({ id: 2 }) };
  const almacen = { guardar: vi.fn().mockResolvedValue(['n.jpg']), borrar: vi.fn() };
  const service = new LugaresService(
    { lugarTuristico, empresa } as unknown as PrismaService,
    almacen as unknown as AlmacenImagenes,
  );
  return { lugarTuristico, almacen, service };
};

describe('LugaresService', () => {
  it('listarMios solo consulta lugares activos de la empresa del usuario', async () => {
    const { lugarTuristico, service } = crear();
    await service.listarMios(5);
    expect(lugarTuristico.findMany.mock.calls[0][0].where).toEqual({
      activo: true, empresa: { usuario_id: 5 },
    });
  });

  it('el catálogo oculta lugares dados de baja y empresas no aprobadas', async () => {
    const { lugarTuristico, service } = crear();
    await service.listarPublicos();
    expect(lugarTuristico.findMany.mock.calls[0][0].where).toEqual({
      activo: true, empresa: { verificada: true, usuario: { activo: true } },
    });
  });

  it('crear asocia el lugar a la empresa del usuario', async () => {
    const { lugarTuristico, service } = crear();
    lugarTuristico.create.mockResolvedValue(fila);
    await service.crear(5, dto, [foto]);
    expect(lugarTuristico.create.mock.calls[0][0].data.empresa_id).toBe(2);
  });

  it('crear sin imágenes o con cierre antes de apertura → 400 sin escribir nada', async () => {
    const { almacen, service } = crear();
    await expect(service.crear(5, dto, [])).rejects.toThrow(BadRequestException);
    const invertido = { ...dto, horarios: [{ dia: 1, apertura: '18:00', cierre: '09:00' }] };
    await expect(service.crear(5, invertido, [foto])).rejects.toThrow(BadRequestException);
    expect(almacen.guardar).not.toHaveBeenCalled();
  });

  it('si la base de datos falla, borra las imágenes recién escritas', async () => {
    const { lugarTuristico, almacen, service } = crear();
    lugarTuristico.create.mockRejectedValue(new Error('db'));
    await expect(service.crear(5, dto, [foto])).rejects.toThrow('db');
    expect(almacen.borrar).toHaveBeenCalledWith(['n.jpg']);
  });

  it('actualizar un lugar ajeno → 404', async () => {
    const { lugarTuristico, service } = crear();
    lugarTuristico.findFirst.mockResolvedValue(null);
    await expect(service.actualizar(5, 3, dto, [])).rejects.toThrow(NotFoundException);
    expect(lugarTuristico.update).not.toHaveBeenCalled();
  });

  it('actualizar no permite dejar el lugar sin imágenes', async () => {
    const { lugarTuristico, service } = crear();
    lugarTuristico.findFirst.mockResolvedValue(fila);
    await expect(service.actualizar(5, 3, { ...dto, eliminar_imagenes: [7] }, [])).rejects.toThrow(
      BadRequestException,
    );
  });

  it('eliminar desactiva; si no es propio → 404', async () => {
    const { lugarTuristico, service } = crear();
    lugarTuristico.updateMany.mockResolvedValue({ count: 1 });
    await service.eliminar(5, 3);
    expect(lugarTuristico.updateMany.mock.calls[0][0].data).toEqual({ activo: false });
    lugarTuristico.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.eliminar(5, 3)).rejects.toThrow(NotFoundException);
  });
});
