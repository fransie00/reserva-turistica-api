import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { AcompananteDto } from './acompanante.dto.js';

export class CrearReservaDto {
  @IsInt({ message: 'Selecciona un horario' })
  @Min(1, { message: 'Selecciona un horario' })
  @Max(2147483647, { message: 'Selecciona un horario' })
  bloque_id: number;

  @IsInt({ message: 'La cantidad de personas debe ser un número entero' })
  @Min(1, { message: 'Indica al menos 1 persona' })
  @Max(10000, { message: 'La cantidad de personas es demasiado alta' })
  cantidad_personas: number;

  /** Uno por cada persona además del cliente. El servicio exige la cantidad exacta. */
  @IsOptional()
  @IsArray({ message: 'La lista de acompañantes no es válida' })
  @ValidateNested({ each: true })
  @Type(() => AcompananteDto)
  acompanantes?: AcompananteDto[];

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(500, { message: 'Las notas no pueden superar 500 caracteres' })
  notas?: string;
}
