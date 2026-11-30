import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { problemaDeContrasena } from '../../common/utils/contrasena.util.js';
import { LoginDto } from './login.dto.js';
import { RestablecerPasswordDto } from './recuperar-password.dto.js';
import { RegisterDto } from './register.dto.js';

const registro = {
  rut: '12.345.678-5',
  nombre_completo: 'Ana Pérez',
  email: 'ana@mail.com',
  rol: 'cliente',
};

const mensajes = async (clase: new () => object, plano: object) =>
  (await validate(plainToInstance(clase, plano)))
    .filter((e) => e.property === 'password')
    .flatMap((e) => Object.values(e.constraints ?? {}));

const CORTA = 'La contraseña debe tener al menos 10 caracteres';
const LARGA = 'La contraseña es demasiado larga';
const COMUN = 'Esa contraseña es muy común. Elige otra.';

describe.each([
  ['registro', RegisterDto, registro],
  ['restablecimiento', RestablecerPasswordDto, { token: 'abc' }],
])('política de contraseñas en el %s', (_nombre, clase, resto) => {
  const probar = (password: unknown) => mensajes(clase, { ...resto, password });

  it.each(['12345678', 'abcdefghi'])('rechaza la corta "%s"', async (clave) => {
    expect(await probar(clave)).toContain(CORTA);
  });

  it.each([
    '1234567890',
    '0123456789',
    'aaaaaaaaaaaa',
    'qwertyuiop',
    'password123',
    'PASSWORD123',
    'contraseña123',
    'Bienvenido2026',
    'administrador',
    'qwerty123456!',
  ])('rechaza la común "%s"', async (clave) => {
    expect(await probar(clave)).toEqual([COMUN]);
  });

  // bcrypt ignora lo que pasa de 72 bytes; la ñ ocupa dos.
  it('cuenta bytes y no caracteres para el máximo', async () => {
    expect(await probar('añ'.repeat(24))).toEqual([]);
    expect(await probar('añ'.repeat(25))).toEqual([LARGA]);
  });

  it.each([
    'secreto123',
    'caballo-verde-lago',
    'Volcan.Villarrica.9',
    'mi contraseña larga',
  ])('acepta "%s"', async (clave) => {
    expect(await probar(clave)).toEqual([]);
  });

  it('rechaza lo que no es texto', async () => {
    expect(await probar(1234567890123)).not.toEqual([]);
  });
});

describe('login', () => {
  it('no aplica la política: las cuentas existentes siguen entrando', async () => {
    const plano = { email: 'ana@mail.com', password: '12345678' };
    expect(await mensajes(LoginDto, plano)).toEqual([]);
  });
});

describe('problemaDeContrasena', () => {
  it('devuelve null cuando la contraseña sirve', () => {
    expect(problemaDeContrasena('caballo-verde-lago')).toBeNull();
  });
});
