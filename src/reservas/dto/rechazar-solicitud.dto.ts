import { Transform } from 'class-transformer';
import { IsNotEmpty, MaxLength } from 'class-validator';

const OBLIGATORIO = 'Es obligatorio escribir el motivo del rechazo';

export class RechazarSolicitudDto {
  /** Se recorta antes de validar: solo espacios cuenta como vacío. Lo verá el cliente. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : '',
  )
  @IsNotEmpty({ message: OBLIGATORIO })
  @MaxLength(500, { message: 'El motivo no puede superar 500 caracteres' })
  motivo: string = '';
}
