import 'reflect-metadata';
import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';

const cuenta = async (sesion_version: number) => ({
  id: 1,
  rut: '12345678-5',
  nombre_completo: 'Ana',
  email: 'a@b.cl',
  password_hash: await bcrypt.hash('caballo-verde-lago', 4),
  activo: true,
  rol: { nombre: 'cliente' },
  sesion_version,
});

const payload = { sub: 1, email: 'a@b.cl', rol: 'cliente' as const };

const estrategia = async (version: number) => {
  const prisma = {
    usuario: { findUnique: vi.fn().mockResolvedValue(await cuenta(version)) },
  } as unknown as PrismaService;
  const config = {
    getOrThrow: () => 'secreto-de-prueba',
  } as unknown as ConfigService;
  return new JwtStrategy(config, prisma);
};

describe('cierre de sesión', () => {
  it('rechaza un token emitido antes de cerrar la sesión', async () => {
    const strategy = await estrategia(1);
    await expect(strategy.validate({ ...payload, ver: 0 })).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('acepta un token de la sesión vigente', async () => {
    const strategy = await estrategia(1);
    await expect(
      strategy.validate({ ...payload, ver: 1 }),
    ).resolves.toMatchObject({ id: 1 });
  });

  // Los tokens emitidos antes de este cambio no traen versión.
  it('un token sin versión vale mientras no se haya cerrado sesión', async () => {
    await expect(
      (await estrategia(0)).validate(payload),
    ).resolves.toMatchObject({ id: 1 });
    await expect((await estrategia(1)).validate(payload)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('el login firma la versión vigente', async () => {
    const prisma = {
      usuario: { findUnique: vi.fn().mockResolvedValue(await cuenta(3)) },
    };
    const jwt = { signAsync: vi.fn().mockResolvedValue('t') };
    const service = new AuthService(
      prisma as unknown as PrismaService,
      jwt as unknown as JwtService,
    );
    await service.login({ email: 'a@b.cl', password: 'caballo-verde-lago' });
    expect(jwt.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({ ver: 3 }),
    );
  });

  it('cerrar sesión avanza la versión de esa cuenta', async () => {
    const prisma = { usuario: { update: vi.fn() } };
    const service = new AuthService(
      prisma as unknown as PrismaService,
      {} as JwtService,
    );
    await service.cerrarSesion(7);
    expect(prisma.usuario.update).toHaveBeenCalledWith({
      where: { id: 7 },
      data: { sesion_version: { increment: 1 } },
    });
  });
});
