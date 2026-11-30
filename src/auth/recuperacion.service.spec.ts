import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Mailer } from '@nestjs/mail';
import type { PrismaService } from '../prisma/prisma.service.js';
import { RecuperacionService } from './recuperacion.service.js';

const usuario = {
  id: 1,
  email: 'ana@mail.com',
  nombre_completo: 'Ana',
  activo: true,
};

const crear = () => {
  const prisma = {
    usuario: {
      findUnique: vi.fn().mockResolvedValue(usuario),
      update: vi.fn(),
    },
    tokenRecuperacion: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  const mailer = { send: vi.fn().mockResolvedValue({}) };
  const config = { get: vi.fn().mockReturnValue('http://web.test') };
  const service = new RecuperacionService(
    prisma as unknown as PrismaService,
    mailer as unknown as Mailer,
    config as unknown as ConfigService,
  );
  return { service, prisma, mailer };
};

describe('RecuperacionService', () => {
  it('envía el enlace y guarda solo el hash del token', async () => {
    const { service, prisma, mailer } = crear();
    await service.solicitar(usuario.email);

    const { text } = mailer.send.mock.calls[0][0] as { text: string };
    const token = /restablecer\?token=([\w-]+)/.exec(text)?.[1];
    const guardado = prisma.tokenRecuperacion.create.mock.calls[0][0].data;
    expect(token).toBeDefined();
    expect(guardado.token_hash).toHaveLength(64);
    expect(guardado.token_hash).not.toBe(token);
  });

  it.each([
    ['no existe', null],
    ['está desactivada', { ...usuario, activo: false }],
  ])('no envía nada si la cuenta %s', async (_caso, encontrado) => {
    const { service, prisma, mailer } = crear();
    prisma.usuario.findUnique.mockResolvedValue(encontrado);
    await service.solicitar(usuario.email);
    expect(mailer.send).not.toHaveBeenCalled();
  });

  it('no repite el correo antes de un minuto', async () => {
    const { service, prisma, mailer } = crear();
    prisma.tokenRecuperacion.findMany.mockResolvedValue([
      { creado_en: new Date() },
    ]);
    await service.solicitar(usuario.email);
    expect(mailer.send).not.toHaveBeenCalled();
  });

  it('rechaza un enlace usado o vencido sin cambiar la contraseña', async () => {
    const { service, prisma } = crear();
    prisma.tokenRecuperacion.findUnique.mockResolvedValue({
      id: 1,
      usuario_id: 1,
      usuario,
    });
    prisma.tokenRecuperacion.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.restablecer('x', 'nueva-clave')).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.usuario.update).not.toHaveBeenCalled();
  });
});

describe('RecuperacionService.cuentaDelEnlace', () => {
  const vigente = {
    usado_en: null,
    expira_en: new Date(Date.now() + 60_000),
    usuario: { ...usuario, email: 'francisco@mail.com' },
  };

  it('dice de qué cuenta es el enlace, con el correo oculto y sin gastarlo', async () => {
    const { service, prisma } = crear();
    prisma.tokenRecuperacion.findUnique.mockResolvedValue(vigente);

    await expect(service.cuentaDelEnlace('abc')).resolves.toBe(
      'fra***@mail.com',
    );
    expect(prisma.tokenRecuperacion.updateMany).not.toHaveBeenCalled();
  });

  it('muestra una sola letra si el correo es muy corto', async () => {
    const { service, prisma } = crear();
    prisma.tokenRecuperacion.findUnique.mockResolvedValue({
      ...vigente,
      usuario: { ...usuario, email: 'ana@mail.com' },
    });

    await expect(service.cuentaDelEnlace('abc')).resolves.toBe('a***@mail.com');
  });

  it.each([
    ['no existe', null],
    ['ya se usó', { ...vigente, usado_en: new Date() }],
    ['venció', { ...vigente, expira_en: new Date(Date.now() - 1000) }],
    [
      'es de una cuenta desactivada',
      { ...vigente, usuario: { ...vigente.usuario, activo: false } },
    ],
  ])('rechaza un enlace que %s', async (_caso, encontrado) => {
    const { service, prisma } = crear();
    prisma.tokenRecuperacion.findUnique.mockResolvedValue(encontrado);

    await expect(service.cuentaDelEnlace('abc')).rejects.toThrow(
      BadRequestException,
    );
  });
});
