import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class FiltroCatalogoDto {
  /** Palabra clave: se busca en el nombre, el tipo y la descripción del servicio. */
  @IsOptional()
  @IsString()
  @MaxLength(80, { message: 'La búsqueda no puede superar 80 caracteres' })
  buscar?: string;

  /** Categoría elegida de la lista: coincidencia completa. */
  @IsOptional()
  @IsString()
  @MaxLength(80, {
    message: 'El tipo de servicio no puede superar 80 caracteres',
  })
  tipo?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Empresa no válida' })
  @Min(1, { message: 'Empresa no válida' })
  @Max(2147483647, { message: 'Empresa no válida' })
  empresa?: number;
}
