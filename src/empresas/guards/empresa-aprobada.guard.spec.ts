import 'reflect-metadata';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { EmpresaAprobadaGuard } from './empresa-aprobada.guard.js';

const contexto = {
  switchToHttp: () => ({
    getRequest: () => ({ user: { id: 5, rol: 'empresa' } }),
  }),
} as unknown as ExecutionContext;

const crear = (fila: { verificada: boolean } | null) => {
  const findUnique = vi.fn().mockResolvedValue(fila);
  return new EmpresaAprobadaGuard({
    empresa: { findUnique },
  } as unknown as PrismaService);
};

describe('EmpresaAprobadaGuard', () => {
  it('deja pasar a una empresa aprobada', async () => {
    await expect(
      crear({ verificada: true }).canActivate(contexto),
    ).resolves.toBe(true);
  });

  it('bloquea a una empresa pendiente o sin perfil', async () => {
    await expect(
      crear({ verificada: false }).canActivate(contexto),
    ).rejects.toThrow(ForbiddenException);
    await expect(crear(null).canActivate(contexto)).rejects.toThrow(
      ForbiddenException,
    );
  });
});
