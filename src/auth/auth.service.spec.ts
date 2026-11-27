import 'reflect-metadata';
import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';
import type { RegisterDto } from './dto/register.dto.js';

const registro: RegisterDto = {
  rut: '12345678-5',
  nombre_completo: 'Ana',
  email: 'ana@mail.com',
  password: 'secreto123',
  rol: 'cliente',
};

const crear = () => {
  const prisma = {
    rol: {
      findUnique: vi.fn().mockResolvedValue({ id: 3, nombre: 'cliente' }),
    },
    usuario: { create: vi.fn(), findUnique: vi.fn() },
  };
  const jwt = { signAsync: vi.fn().mockResolvedValue('token-falso') };
  const service = new AuthService(
    prisma as unknown as PrismaService,
    jwt as unknown as JwtService,
  );
  return { service, prisma, jwt };
};

describe('AuthService', () => {
  it('register: hashea la contraseña y no expone password_hash', async () => {
    const { service, prisma } = crear();
    prisma.usuario.create.mockImplementation(
      async ({ data }: { data: { password_hash: string } }) => ({
        id: 1,
        ...registro,
        password_hash: data.password_hash,
        activo: true,
        rol: { nombre: 'cliente' },
      }),
    );
    const res = await service.register(registro);
    const guardado = prisma.usuario.create.mock.calls[0][0].data
      .password_hash as string;
    expect(guardado).not.toBe(registro.password);
    expect(await bcrypt.compare(registro.password, guardado)).toBe(true);
    expect(res.access_token).toBe('token-falso');
    expect(res.usuario).not.toHaveProperty('password_hash');
    expect(res.usuario.rol).toBe('cliente');
  });

  it('register: email o RUT duplicado → 409', async () => {
    const { service, prisma } = crear();
    prisma.usuario.create.mockRejectedValue({
      code: 'P2002',
      meta: { target: ['email'] },
    });
    await expect(service.register(registro)).rejects.toThrow(ConflictException);
  });

  it('login: usuario inexistente → 401', async () => {
    const { service, prisma } = crear();
    prisma.usuario.findUnique.mockResolvedValue(null);
    await expect(
      service.login({ email: 'x@y.cl', password: 'cualquiera1' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('login: contraseña incorrecta → 401', async () => {
    const { service, prisma } = crear();
    prisma.usuario.findUnique.mockResolvedValue({
      id: 1,
      rut: 'r',
      nombre_completo: 'n',
      email: 'e',
      activo: true,
      password_hash: await bcrypt.hash('correcta123', 4),
      rol: { nombre: 'cliente' },
    });
    await expect(
      service.login({ email: 'e', password: 'incorrecta1' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('login: cuenta inactiva con contraseña correcta → 403', async () => {
    const { service, prisma } = crear();
    prisma.usuario.findUnique.mockResolvedValue({
      id: 1,
      rut: 'r',
      nombre_completo: 'n',
      email: 'e',
      activo: false,
      password_hash: await bcrypt.hash('correcta123', 4),
      rol: { nombre: 'cliente' },
    });
    await expect(
      service.login({ email: 'e', password: 'correcta123' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('login: credenciales válidas → token y usuario público', async () => {
    const { service, prisma, jwt } = crear();
    prisma.usuario.findUnique.mockResolvedValue({
      id: 7,
      rut: 'r',
      nombre_completo: 'n',
      email: 'e',
      activo: true,
      password_hash: await bcrypt.hash('correcta123', 4),
      rol: { nombre: 'empresa' },
    });
    const res = await service.login({ email: 'e', password: 'correcta123' });
    expect(jwt.signAsync).toHaveBeenCalledWith({
      sub: 7,
      email: 'e',
      rol: 'empresa',
    });
    expect(res.usuario.rol).toBe('empresa');
  });
});
