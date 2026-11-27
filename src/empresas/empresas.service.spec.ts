import 'reflect-metadata';
import { ConflictException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import { EmpresasService } from './empresas.service.js';

const fila = {
  id: 1,
  usuario_id: 5,
  rut: '76543210-3',
  nombre_comercial: 'Kayak Sur',
  descripcion: null,
  categoria: 'Aventura',
  direccion: null,
  ciudad: 'Pucón',
  verificada: true,
};

const crear = () => {
  const empresa = {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    upsert: vi.fn(),
    updateManyAndReturn: vi.fn(),
  };
  return {
    empresa,
    service: new EmpresasService({ empresa } as unknown as PrismaService),
  };
};

describe('EmpresasService', () => {
  it('listarVerificadas filtra por verificada y cuenta activa, sin exponer RUT', async () => {
    const { empresa, service } = crear();
    empresa.findMany.mockResolvedValue([fila]);
    const res = await service.listarVerificadas();
    expect(empresa.findMany.mock.calls[0][0].where).toEqual({
      verificada: true,
      usuario: { activo: true },
    });
    expect(res[0]).not.toHaveProperty('rut');
    expect(res[0]).not.toHaveProperty('verificada');
  });

  it('obtenerVerificada: no verificada o inexistente → 404', async () => {
    const { empresa, service } = crear();
    empresa.findFirst.mockResolvedValue(null);
    await expect(service.obtenerVerificada(9)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('guardarMiEmpresa no toca `verificada` y mapea RUT duplicado a 409', async () => {
    const { empresa, service } = crear();
    const dto = {
      rut: fila.rut,
      nombre_comercial: 'X',
      categoria: 'Y',
      ciudad: 'Z',
    };
    empresa.upsert.mockResolvedValue({ ...fila, verificada: false });
    await service.guardarMiEmpresa(5, dto);
    expect(empresa.upsert.mock.calls[0][0].update).not.toHaveProperty(
      'verificada',
    );
    expect(empresa.upsert.mock.calls[0][0].create).toEqual({
      usuario_id: 5,
      ...dto,
    });

    empresa.upsert.mockRejectedValue({ code: 'P2002' });
    await expect(service.guardarMiEmpresa(5, dto)).rejects.toThrow(
      ConflictException,
    );
  });

  it('guardarMiEmpresa no permite cambiar el RUT de una empresa aprobada', async () => {
    const { empresa, service } = crear();
    empresa.findUnique.mockResolvedValue(fila);
    const dto = {
      rut: '11111111-1',
      nombre_comercial: 'X',
      categoria: 'Y',
      ciudad: 'Z',
    };
    await expect(service.guardarMiEmpresa(5, dto)).rejects.toThrow(
      ConflictException,
    );
    expect(empresa.upsert).not.toHaveBeenCalled();
  });

  it('cambiarVerificacion: empresa inexistente → 404', async () => {
    const { empresa, service } = crear();
    empresa.updateManyAndReturn.mockResolvedValue([]);
    await expect(
      service.cambiarVerificacion(9, { verificada: true }),
    ).rejects.toThrow(NotFoundException);
  });
});
