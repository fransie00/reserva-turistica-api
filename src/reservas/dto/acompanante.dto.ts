import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { normalizarRut } from '../../common/utils/rut.util.js';
import { IsRut } from '../../common/validators/is-rut.validator.js';

export class AcompananteDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'El nombre del acompañante es obligatorio' })
  @IsNotEmpty({ message: 'El nombre del acompañante es obligatorio' })
  @MaxLength(150, { message: 'El nombre no puede superar 150 caracteres' })
  nombre_completo: string;

  @Transform(({ value }) => normalizarRut(value))
  @IsRut()
  rut: string;
}
