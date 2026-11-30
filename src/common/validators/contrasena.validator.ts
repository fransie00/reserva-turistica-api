import { ValidateBy } from 'class-validator';
import { problemaDeContrasena } from '../utils/contrasena.util.js';

/** Para contraseñas nuevas. El login no la usa, así las cuentas existentes siguen entrando. */
export const ContrasenaSegura = (): PropertyDecorator =>
  ValidateBy({
    name: 'contrasenaSegura',
    validator: {
      validate: (valor: unknown) => problemaDeContrasena(valor) === null,
      defaultMessage: (args) => problemaDeContrasena(args?.value) ?? '',
    },
  });
