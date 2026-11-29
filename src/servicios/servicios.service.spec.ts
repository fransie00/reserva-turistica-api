import 'reflect-metadata';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service.js';
import { GuardarServicioDto } from './dto/guardar-servicio.dto.js';
import { ServiciosService } from './servicios.service.js';

const dto = {
  lugar_id: 3,
  nombre: 'Lancha',
  tipo: 'Paseo en lancha',
  descripcion: 'Paseo',
  duracion_minutos: 60,
  precio: 15000,
};

const crear = () => {
  const servicio = {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  };
  const lugarTuristico = { findFirst: vi.fn().mockResolvedValue({ id: 3 }) };
  const service = new ServiciosService({
    servicio,
    lugarTuristico,
  } as unknown as PrismaService);
  return { servicio, lugarTuristico, service };
};

const camposInvalidos = async (cambios: object) =>
  (
    await validate(plainToInstance(GuardarServicioDto, { ...dto, ...cambios }))
  ).map((e) => e.property);

describe('ServiciosService', () => {
  it('listarMios filtra por la empresa del usuario', async () => {
    const { servicio, service } = crear();
    await service.listarMios(5);
    expect(servicio.findMany.mock.calls[0][0].where).toEqual({
      lugar: { empresa: { usuario_id: 5 } },
    });
  });

  it('crear en un lugar propio y vigente', async () => {
    const { servicio, lugarTuristico, service } = crear();
    await service.crear(5, dto);
    expect(lugarTuristico.findFirst.mock.calls[0][0].where).toEqual({
      id: 3,
      activo: true,
      empresa: { usuario_id: 5 },
    });
    expect(servicio.create.mock.calls[0][0].data).toEqual(dto);
  });

  it('crear o reasignar a un lugar ajeno → 400 sin escribir', async () => {
    const { servicio, lugarTuristico, service } = crear();
    lugarTuristico.findFirst.mockResolvedValue(null);
    servicio.findFirst.mockResolvedValue({ id: 1 });
    await expect(service.crear(5, dto)).rejects.toThrow(BadRequestException);
    await expect(service.actualizar(5, 1, dto)).rejects.toThrow(
      BadRequestException,
    );
    expect(servicio.create).not.toHaveBeenCalled();
    expect(servicio.update).not.toHaveBeenCalled();
  });

  it('editar o cambiar estado de un servicio ajeno → 404', async () => {
    const { servicio, service } = crear();
    servicio.findFirst.mockResolvedValue(null);
    await expect(service.actualizar(5, 1, dto)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.cambiarEstado(5, 1, 'pausado')).rejects.toThrow(
      NotFoundException,
    );
    expect(servicio.update).not.toHaveBeenCalled();
  });

  it('exige un tipo de servicio, admite uno personalizado y lo recorta', async () => {
    for (const tipo of [undefined, '', '   ', 'a'.repeat(81)]) {
      expect(await camposInvalidos({ tipo })).toEqual(['tipo']);
    }
    expect(await camposInvalidos({ tipo: 'Cabalgata en la playa' })).toEqual(
      [],
    );
    expect(
      plainToInstance(GuardarServicioDto, { ...dto, tipo: '  Buceo ' }).tipo,
    ).toBe('Buceo');
  });

  it('valida lugar, campos obligatorios, duración y precio', async () => {
    expect(await camposInvalidos({})).toEqual([]);
    expect(await camposInvalidos({ precio: 0 })).toEqual([]);
    expect(await camposInvalidos({ lugar_id: undefined })).toEqual([
      'lugar_id',
    ]);
    expect(await camposInvalidos({ nombre: '  ', descripcion: '' })).toEqual([
      'nombre',
      'descripcion',
    ]);
    expect(await camposInvalidos({ duracion_minutos: 0 })).toEqual([
      'duracion_minutos',
    ]);
    expect(await camposInvalidos({ precio: -1 })).toEqual(['precio']);
    expect(await camposInvalidos({ precio: undefined })).toEqual(['precio']);
  });
});
