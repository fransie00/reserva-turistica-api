import { registerDecorator, ValidationOptions } from 'class-validator';
import { esRutValido } from '../utils/rut.util.js';

/** Valida que el string sea un RUT chileno normalizado (usar junto a `@Transform(normalizarRut)`). */
export function IsRut(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (object: object, propertyName: string | symbol): void => {
    registerDecorator({
      name: 'isRut',
      target: object.constructor,
      propertyName: propertyName as string,
      options: {
        message:
          'El RUT no es válido. Formato esperado: 12345678-9 o 12345678-K',
        ...validationOptions,
      },
      validator: {
        validate: (value: unknown): boolean =>
          typeof value === 'string' && esRutValido(value),
      },
    });
  };
}
