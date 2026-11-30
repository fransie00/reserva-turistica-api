import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CrearReservaDto } from './crear-reserva.dto.js';

const preparar = (acompanante: object) =>
  plainToInstance(CrearReservaDto, {
    bloque_id: 5,
    cantidad_personas: 2,
    acompanantes: [acompanante],
  });

describe('CrearReservaDto', () => {
  it('normaliza el nombre y el RUT del acompañante', async () => {
    const dto = preparar({ nombre_completo: ' Ana ', rut: '11.111.111-1' });
    await expect(validate(dto)).resolves.toEqual([]);
    expect(dto.acompanantes?.[0]).toEqual({
      nombre_completo: 'Ana',
      rut: '11111111-1',
    });
  });

  it.each([
    ['nombre vacío', { nombre_completo: '  ', rut: '11111111-1' }],
    ['sin RUT', { nombre_completo: 'Ana' }],
    ['dígito verificador malo', { nombre_completo: 'Ana', rut: '11111111-2' }],
  ])('rechaza un acompañante con %s', async (_caso, acompanante) => {
    await expect(validate(preparar(acompanante))).resolves.toHaveLength(1);
  });
});

describe('CrearReservaDto: máximo de cupos', () => {
  const pedir = (personas: number) =>
    plainToInstance(CrearReservaDto, {
      bloque_id: 5,
      cantidad_personas: personas,
      acompanantes: Array.from({ length: personas - 1 }, () => ({
        nombre_completo: 'Ana',
        rut: '11111111-1',
      })),
    });

  it('acepta 5 cupos', async () => {
    await expect(validate(pedir(5))).resolves.toEqual([]);
  });

  it('rechaza 6 cupos', async () => {
    const errores = await validate(pedir(6));
    expect(
      errores.flatMap((e) => Object.values(e.constraints ?? {})),
    ).toContain('Puedes reservar como máximo 5 cupos por salida');
  });
});
