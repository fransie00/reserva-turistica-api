import 'reflect-metadata';
import { ConflictException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service.js';
import { GuardarEmpresaDto } from './dto/guardar-empresa.dto.js';
import { EmpresasService } from './empresas.service.js';

const fila = {
  id: 1,
  usuario_id: 5,
  rut: '76543210-3',
  nombre_comercial: 'Kayak Sur',
  descripcion: 'Antigua',
  categoria: 'Aventura',
  direccion: 'Calle 1',
  ciudad: 'Pucón',
  verificada: true,
};

const igual = {
  rut: fila.rut,
  nombre_comercial: fila.nombre_comercial,
  categoria: fila.categoria,
  ciudad: fila.ciudad,
};

const crear = (verificada: boolean) => {
  const empresa = {
    findUnique: vi.fn().mockResolvedValue({ ...fila, verificada }),
    upsert: vi.fn().mockResolvedValue({ ...fila, verificada }),
  };
  return {
    empresa,
    service: new EmpresasService({ empresa } as unknown as PrismaService),
  };
};

describe('datos de una empresa aprobada', () => {
  it.each([
    ['el nombre', { nombre_comercial: 'Otro Nombre' }],
    ['el RUT', { rut: '11111111-1' }],
  ])('no permite cambiar %s', async (_campo, cambio) => {
    const { empresa, service } = crear(true);
    await expect(
      service.guardarMiEmpresa(5, { ...igual, ...cambio }),
    ).rejects.toThrow(ConflictException);
    expect(empresa.upsert).not.toHaveBeenCalled();
  });

  it('sí permite cambiar los demás datos', async () => {
    const { empresa, service } = crear(true);
    const nuevos = {
      categoria: 'Cultura',
      ciudad: 'Villarrica',
      descripcion: 'Nueva',
      direccion: 'Calle 2',
    };
    await service.guardarMiEmpresa(5, { ...igual, ...nuevos });
    expect(empresa.upsert.mock.calls[0][0].update).toMatchObject(nuevos);
  });

  it('antes de la aprobación permite corregir nombre y RUT', async () => {
    const { empresa, service } = crear(false);
    await service.guardarMiEmpresa(5, {
      ...igual,
      rut: '11111111-1',
      nombre_comercial: 'Otro',
    });
    expect(empresa.upsert).toHaveBeenCalled();
  });
});

describe('borrar datos opcionales', () => {
  const preparar = (extra: object) =>
    plainToInstance(GuardarEmpresaDto, { ...igual, ...extra });

  it('un texto vacío se guarda como "sin dato"', async () => {
    const dto = preparar({ descripcion: '   ', direccion: '' });
    await expect(validate(dto)).resolves.toEqual([]);
    expect(dto.descripcion).toBeNull();
    expect(dto.direccion).toBeNull();
  });

  it('un campo que no llega no se modifica', () => {
    const dto = preparar({});
    expect(dto.descripcion).toBeUndefined();
    expect(dto.direccion).toBeUndefined();
  });
});
