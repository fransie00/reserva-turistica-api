import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { MAX_CUPOS_POR_CLIENTE, MENSAJE_MAXIMO } from '../limite-cupos.js';
import { AcompananteDto } from './acompanante.dto.js';

export class CrearReservaDto {
  @IsInt({ message: 'Selecciona un horario' })
  @Min(1, { message: 'Selecciona un horario' })
  @Max(2147483647, { message: 'Selecciona un horario' })
  bloque_id: number;

  @IsInt({ message: 'La cantidad de personas debe ser un número entero' })
  @Min(1, { message: 'Indica al menos 1 persona' })
  @Max(MAX_CUPOS_POR_CLIENTE, { message: MENSAJE_MAXIMO })
  cantidad_personas: number;

  /** Uno por cada persona además del cliente. El servicio exige la cantidad exacta. */
  @IsOptional()
  @IsArray({ message: 'La lista de acompañantes no es válida' })
  @ArrayMaxSize(MAX_CUPOS_POR_CLIENTE - 1, { message: MENSAJE_MAXIMO })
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
