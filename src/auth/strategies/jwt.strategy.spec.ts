import 'reflect-metadata';
import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { JwtStrategy } from './jwt.strategy.js';

const crear = (usuario: unknown) => {
  const findUnique = vi.fn().mockResolvedValue(usuario);
  const config = {
    getOrThrow: () => 'secreto-de-prueba',
  } as unknown as ConfigService;
  const prisma = { usuario: { findUnique } } as unknown as PrismaService;
  return { strategy: new JwtStrategy(config, prisma), findUnique };
};

const payload = { sub: 1, email: 'a@b.cl', rol: 'cliente' as const };

describe('JwtStrategy.validate', () => {
  it('devuelve el usuario público con el rol vigente en base de datos', async () => {
    const { strategy } = crear({
      id: 1,
      rut: '12345678-5',
      nombre_completo: 'Ana',
      email: 'a@b.cl',
      password_hash: 'x',
      activo: true,
      rol: { nombre: 'empresa' },
      sesion_version: 0,
    });
    const usuario = await strategy.validate(payload);
    expect(usuario).toEqual({
      id: 1,
      rut: '12345678-5',
      nombre_completo: 'Ana',
      email: 'a@b.cl',
      rol: 'empresa',
      activo: true,
    });
    expect(usuario).not.toHaveProperty('password_hash');
  });

  it('rechaza si el usuario no existe', async () => {
    const { strategy } = crear(null);
    await expect(strategy.validate(payload)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rechaza si el usuario está inactivo', async () => {
    const { strategy } = crear({
      id: 1,
      activo: false,
      rol: { nombre: 'cliente' },
    });
    await expect(strategy.validate(payload)).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
