import 'reflect-metadata';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard.js';

const contexto = (user?: { rol: string }): ExecutionContext =>
  ({
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

const guardConRoles = (roles?: string[]): RolesGuard => {
  const reflector = new Reflector();
  vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(roles);
  return new RolesGuard(reflector);
};

describe('RolesGuard', () => {
  it('permite si el endpoint no declara roles', () => {
    expect(
      guardConRoles(undefined).canActivate(contexto({ rol: 'cliente' })),
    ).toBe(true);
  });

  it('permite si el rol del usuario está en la lista', () => {
    expect(
      guardConRoles(['admin', 'empresa']).canActivate(
        contexto({ rol: 'empresa' }),
      ),
    ).toBe(true);
  });

  it('lanza 403 si el rol no coincide', () => {
    expect(() =>
      guardConRoles(['admin']).canActivate(contexto({ rol: 'cliente' })),
    ).toThrow(ForbiddenException);
  });

  it('lanza 403 si no hay usuario en la petición', () => {
    expect(() => guardConRoles(['admin']).canActivate(contexto())).toThrow(
      ForbiddenException,
    );
  });
});
