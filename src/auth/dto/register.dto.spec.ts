import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegisterDto } from './register.dto.js';
import { esRutValido, normalizarRut } from '../../common/utils/rut.util.js';

const base = {
  rut: '12.345.678-5',
  nombre_completo: '  Ana Pérez ',
  email: ' ANA@Mail.com ',
  password: 'secreto123',
  rol: 'cliente',
};

const errores = async (plain: object) =>
  (
    await validate(plainToInstance(RegisterDto, plain), {
      whitelist: true,
      forbidNonWhitelisted: true,
    })
  ).map((e) => e.property);

describe('rut.util', () => {
  it('normaliza puntos, guion y K minúscula', () => {
    expect(normalizarRut('12.345.678-5')).toBe('12345678-5');
    expect(normalizarRut('123456785')).toBe('12345678-5');
    expect(normalizarRut('7.654.321-k')).toBe('7654321-K');
  });

  it('valida el dígito verificador', () => {
    expect(esRutValido('12345678-5')).toBe(true);
    expect(esRutValido('12345678-9')).toBe(false);
    expect(esRutValido('abc')).toBe(false);
  });
});

describe('RegisterDto', () => {
  it('acepta un registro válido y normaliza rut, email y nombre', async () => {
    const dto = plainToInstance(RegisterDto, base);
    expect(await errores(base)).toEqual([]);
    expect(dto.rut).toBe('12345678-5');
    expect(dto.email).toBe('ana@mail.com');
    expect(dto.nombre_completo).toBe('Ana Pérez');
  });

  it('rechaza el rol admin', async () => {
    expect(await errores({ ...base, rol: 'admin' })).toContain('rol');
  });

  it('rechaza contraseña corta y RUT inválido', async () => {
    const props = await errores({
      ...base,
      password: '1234',
      rut: '12345678-9',
    });
    expect(props).toEqual(expect.arrayContaining(['password', 'rut']));
  });

  it('normaliza el teléfono, admite vacío y rechaza otros formatos', async () => {
    const con = (telefono: unknown) => ({ ...base, telefono });
    expect(plainToInstance(RegisterDto, con('352200000')).telefono).toBe(
      '+56 35 220 0000',
    );
    expect(await errores(con(''))).toEqual([]);
    expect(await errores(con('12345'))).toContain('telefono');
    expect(await errores(con(912345678))).toContain('telefono');
  });

  it('rechaza propiedades no declaradas', async () => {
    expect(await errores({ ...base, activo: false })).toContain('activo');
  });
});
