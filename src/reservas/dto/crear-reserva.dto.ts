import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CrearReservaDto {
  @IsInt({ message: 'Selecciona un horario' })
  @Min(1, { message: 'Selecciona un horario' })
  @Max(2147483647, { message: 'Selecciona un horario' })
  bloque_id: number;

  @IsInt({ message: 'La cantidad de personas debe ser un número entero' })
  @Min(1, { message: 'Indica al menos 1 persona' })
  @Max(10000, { message: 'La cantidad de personas es demasiado alta' })
  cantidad_personas: number;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(500, { message: 'Las notas no pueden superar 500 caracteres' })
  notas?: string;
}
