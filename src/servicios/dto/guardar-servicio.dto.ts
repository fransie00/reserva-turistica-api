import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { EstadoServicio } from '../../generated/prisma/enums.js';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class GuardarServicioDto {
  @IsInt({ message: 'Selecciona un lugar turístico' })
  @Min(1, { message: 'Selecciona un lugar turístico' })
  @Max(2147483647, { message: 'Selecciona un lugar turístico' })
  lugar_id: number;

  @Transform(trim)
  @IsString({ message: 'El nombre es obligatorio' })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MaxLength(150, { message: 'El nombre no puede superar 150 caracteres' })
  nombre: string;

  /** Categoría de la lista del formulario o una escrita por la empresa. */
  @Transform(trim)
  @IsString({ message: 'El tipo de servicio es obligatorio' })
  @IsNotEmpty({ message: 'El tipo de servicio es obligatorio' })
  @MaxLength(80, {
    message: 'El tipo de servicio no puede superar 80 caracteres',
  })
  tipo: string;

  @Transform(trim)
  @IsString({ message: 'La descripción es obligatoria' })
  @IsNotEmpty({ message: 'La descripción es obligatoria' })
  @MaxLength(2000, {
    message: 'La descripción no puede superar 2000 caracteres',
  })
  descripcion: string;

  @IsInt({ message: 'La duración debe ser un número entero de minutos' })
  @Min(1, { message: 'La duración debe ser mayor que cero' })
  @Max(43200, { message: 'La duración no puede superar 30 días' })
  duracion_minutos: number;

  /** Pesos chilenos; 0 = sin costo. */
  @IsInt({ message: 'El precio de referencia es obligatorio y sin decimales' })
  @Min(0, { message: 'El precio de referencia no puede ser negativo' })
  @Max(100000000, { message: 'El precio de referencia es demasiado alto' })
  precio: number;
}

export class CambiarEstadoServicioDto {
  @IsEnum(EstadoServicio, { message: 'Estado no válido' })
  estado: EstadoServicio;
}
