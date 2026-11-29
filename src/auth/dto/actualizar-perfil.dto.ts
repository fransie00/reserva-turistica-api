import { ValidateIf } from 'class-validator';
import { Telefono } from '../../common/validators/telefono.validator.js';

export class ActualizarPerfilDto {
  /** Cadena vacía o null borran el teléfono. */
  @ValidateIf((_, value) => value !== null)
  @Telefono()
  telefono: string | null;
}
