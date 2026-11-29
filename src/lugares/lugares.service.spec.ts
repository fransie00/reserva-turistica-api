import 'reflect-metadata';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AlmacenImagenes } from './almacen-imagenes.service.js';
import { LugaresService } from './lugares.service.js';

const dto = {
  nombre: 'Mirador',
  descripcion: 'Vista',
  direccion: 'Camino 1',
  ciudad: 'Pucón',
  capacidad: 10,
};
const foto = { buffer: Buffer.from('x') };
const fila = { id: 3, ...dto, imagenes: [{ id: 7, archivo: 'a.jpg' }] };

const crear = () => {
  const lugarTuristico = {
    findMany: vi.fn().mockResolvedValue([]),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  };
  const empresa = { findUniqueOrThrow: vi.fn().mockResolvedValue({ id: 2 }) };
  const almacen = {
    guardar: vi.fn().mockResolvedValue(['n.jpg']),
    borrar: vi.fn(),
  };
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
      activo: true,
      empresa: { usuario_id: 5 },
    });
  });

  it('el catálogo oculta lugares dados de baja y empresas no aprobadas', async () => {
    const { lugarTuristico, service } = crear();
    await service.listarPublicos();
    expect(lugarTuristico.findMany.mock.calls[0][0].where).toEqual({
      activo: true,
      empresa: { verificada: true, usuario: { activo: true } },
    });
  });

  const conTipos = {
    ...fila,
    empresa: {
      id: 2,
      nombre_comercial: 'Andes',
      usuario: { email: 'hola@andes.cl', telefono: null },
    },
    servicios: [
      {
        id: 1,
        nombre: 'Vuelta al puerto',
        tipo: 'Paseo en lancha',
        descripcion: 'Lobos marinos',
        bloques: [],
      },
      {
        id: 2,
        nombre: 'Quincho grande',
        tipo: 'Arriendo de quincho',
        descripcion: 'Con vista a la bahía',
        bloques: [],
      },
    ],
  };

  it.each([
    [{ tipo: 'Paseo en lancha' }, [1]],
    [{ buscar: 'BAHIA' }, [2]],
    [{ buscar: 'lancha' }, [1]],
    // La categoría es exacta: una palabra suelta no basta.
    [{ tipo: 'lancha' }, []],
  ])('filtra los servicios del catálogo: %o', async (filtro, esperados) => {
    const { lugarTuristico, service } = crear();
    lugarTuristico.findMany
      .mockResolvedValueOnce([conTipos])
      .mockResolvedValueOnce(esperados.length ? [conTipos] : []);
    const lugares = await service.listarPublicos(filtro);

    expect(lugares.flatMap((l) => l.servicios.map((s) => s.id))).toEqual(
      esperados,
    );
    expect(lugarTuristico.findMany.mock.calls[1][0].where.id).toEqual({
      in: esperados.length ? [3] : [],
    });
  });

  it('filtra el catálogo por empresa sin perder las reglas de visibilidad', async () => {
    const { lugarTuristico, service } = crear();
    await service.listarPublicos({ empresa: 2 });
    expect(lugarTuristico.findMany.mock.calls[0][0].where).toEqual({
      activo: true,
      empresa: { verificada: true, usuario: { activo: true } },
      empresa_id: 2,
    });
  });

  const filaPublica = {
    ...fila,
    empresa: {
      id: 2,
      nombre_comercial: 'Andes',
      usuario: { email: 'hola@andes.cl', telefono: null },
    },
    servicios: [
      {
        id: 1,
        nombre: 'Kayak',
        descripcion: 'Paseo',
        duracion_minutos: 60,
        precio: 12000,
        bloques: [
          // 2030-01-07 es lunes; 2030-01-05, sábado.
          { fecha: new Date('2030-01-07'), hora_inicio: '15:00' },
          { fecha: new Date('2030-01-05'), hora_inicio: '10:00' },
          { fecha: new Date('2030-01-14'), hora_inicio: '09:00' },
          { fecha: new Date('2030-01-14'), hora_inicio: '15:00' },
        ],
      },
      {
        id: 2,
        nombre: 'Trekking',
        descripcion: 'Caminata',
        duracion_minutos: 90,
        precio: 8000,
        bloques: [],
      },
    ],
  };

  it('el catálogo solo consulta servicios activos', async () => {
    const { lugarTuristico, service } = crear();
    lugarTuristico.findFirst.mockResolvedValue(filaPublica);
    await service.listarPublicos();
    await service.obtenerPublico(3);
    for (const metodo of [lugarTuristico.findMany, lugarTuristico.findFirst]) {
      expect(metodo.mock.calls[0][0].include.servicios.where).toEqual({
        estado: 'disponible',
      });
    }
  });

  it('el catálogo entrega cada servicio con su tarifa, horario y contacto', async () => {
    const { lugarTuristico, service } = crear();
    lugarTuristico.findMany.mockResolvedValue([filaPublica]);
    const [lugar] = await service.listarPublicos();

    expect(lugar.empresa).toEqual({
      id: 2,
      nombre_comercial: 'Andes',
      contacto: { email: 'hola@andes.cl', telefono: null },
    });
    expect(
      lugar.servicios.map(({ nombre, precio, horario }) => ({
        nombre,
        precio,
        horario,
      })),
    ).toEqual([
      {
        nombre: 'Kayak',
        precio: 12000,
        horario: [
          { dia: 1, horas: ['09:00', '15:00'] },
          { dia: 6, horas: ['10:00'] },
        ],
      },
      { nombre: 'Trekking', precio: 8000, horario: [] },
    ]);
    expect(lugar.servicios[0]).not.toHaveProperty('bloques');
  });

  it('el contacto usa el teléfono del lugar y, si no tiene, el de la empresa', async () => {
    const { lugarTuristico, service } = crear();
    const empresa = {
      ...filaPublica.empresa,
      usuario: { email: 'hola@andes.cl', telefono: '+56 9 1234 5678' },
    };
    lugarTuristico.findMany.mockResolvedValue([
      { ...filaPublica, empresa, telefono: '+56 35 220 0000' },
      { ...filaPublica, empresa, telefono: null },
    ]);
    const lugares = await service.listarPublicos();
    expect(lugares.map((l) => l.empresa.contacto.telefono)).toEqual([
      '+56 35 220 0000',
      '+56 9 1234 5678',
    ]);
  });

  it('crear asocia el lugar a la empresa del usuario', async () => {
    const { lugarTuristico, service } = crear();
    lugarTuristico.create.mockResolvedValue(fila);
    await service.crear(5, dto, [foto]);
    expect(lugarTuristico.create.mock.calls[0][0].data.empresa_id).toBe(2);
  });

  it('crear sin imágenes → 400 sin escribir nada', async () => {
    const { almacen, service } = crear();
    await expect(service.crear(5, dto, [])).rejects.toThrow(
      BadRequestException,
    );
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
    await expect(service.actualizar(5, 3, dto, [])).rejects.toThrow(
      NotFoundException,
    );
    expect(lugarTuristico.update).not.toHaveBeenCalled();
  });

  it('actualizar no permite dejar el lugar sin imágenes', async () => {
    const { lugarTuristico, service } = crear();
    lugarTuristico.findFirst.mockResolvedValue(fila);
    await expect(
      service.actualizar(5, 3, { ...dto, eliminar_imagenes: [7] }, []),
    ).rejects.toThrow(BadRequestException);
  });

  it('eliminar desactiva; si no es propio → 404', async () => {
    const { lugarTuristico, service } = crear();
    lugarTuristico.updateMany.mockResolvedValue({ count: 1 });
    await service.eliminar(5, 3);
    expect(lugarTuristico.updateMany.mock.calls[0][0].data).toEqual({
      activo: false,
    });
    lugarTuristico.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.eliminar(5, 3)).rejects.toThrow(NotFoundException);
  });
});
