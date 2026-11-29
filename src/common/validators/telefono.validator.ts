import { Transform } from 'class-transformer';
import { registerDecorator } from 'class-validator';
import {
  formatearTelefono,
  MENSAJE_TELEFONO,
} from '../utils/telefono.util.js';

/** Vacío = sin teléfono (null). Lo inválido se deja igual para que falle la validación. */
const normalizar = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') return value;
  if (!value.trim()) return null;
  return formatearTelefono(value) ?? value;
};

/** Celular o fijo chileno; guarda el formato canónico. Combinar con `@IsOptional()`. */
export function Telefono(): PropertyDecorator {
  return (object: object, propertyName: string | symbol): void => {
    Transform(normalizar)(object, propertyName);
    registerDecorator({
      name: 'telefono',
      target: object.constructor,
      propertyName: propertyName as string,
      options: { message: MENSAJE_TELEFONO },
      validator: {
        validate: (value: unknown): boolean =>
          typeof value === 'string' && formatearTelefono(value) !== null,
      },
    });
  };
}
