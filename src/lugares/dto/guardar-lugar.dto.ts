import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Telefono } from '../../common/validators/telefono.validator.js';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** En multipart/form-data las listas llegan como texto JSON. */
const desdeJson = (value: unknown): unknown => {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

/** Campos de texto del formulario; las imágenes llegan aparte como archivos. */
export class GuardarLugarDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MaxLength(150)
  nombre: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'La descripción es obligatoria' })
  @MaxLength(2000)
  descripcion: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'La dirección es obligatoria' })
  @MaxLength(200)
  direccion: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'La ciudad es obligatoria' })
  @MaxLength(80)
  ciudad: string;

  @Type(() => Number)
  @IsInt({ message: 'La capacidad debe ser un número entero' })
  @Min(1, { message: 'La capacidad debe ser al menos 1' })
  @Max(10000, { message: 'La capacidad no puede superar 10000' })
  capacidad: number;

  /** Opcional: sin él se muestra el de la empresa. Vacío lo borra. */
  @IsOptional()
  @Telefono()
  telefono?: string | null;
}

export class ActualizarLugarDto extends GuardarLugarDto {
  /** Ids de las imágenes actuales que se quitan. */
  @IsOptional()
  @Transform(({ value }) => desdeJson(value))
  @IsArray()
  @IsInt({ each: true })
  eliminar_imagenes?: number[];
}
