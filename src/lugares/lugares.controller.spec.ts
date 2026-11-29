import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ROLES_KEY } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { DisponibilidadPublicaController } from '../disponibilidad/disponibilidad.controller.js';
import { LugaresController } from './lugares.controller.js';

const metodo = (nombre: 'listar' | 'tipos' | 'detalle'): object =>
  Object.getOwnPropertyDescriptor(LugaresController.prototype, nombre)!
    .value as object;

describe('acceso al catálogo', () => {
  it.each([
    ['listado', metodo('listar')],
    ['tipos', metodo('tipos')],
    ['detalle', metodo('detalle')],
    ['disponibilidad', DisponibilidadPublicaController],
  ])('%s: exige sesión de cliente', (_, destino) => {
    expect(Reflect.getMetadata(GUARDS_METADATA, destino)).toEqual([
      JwtAuthGuard,
      RolesGuard,
    ]);
    expect(Reflect.getMetadata(ROLES_KEY, destino)).toEqual(['cliente']);
  });
});
