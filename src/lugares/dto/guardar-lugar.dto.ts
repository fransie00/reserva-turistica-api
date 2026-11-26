import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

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

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export class HorarioDto {
  /** 1 = lunes ... 7 = domingo */
  @IsInt()
  @Min(1)
  @Max(7)
  dia: number;

  @Matches(HORA, { message: 'La hora de apertura debe tener formato HH:MM' })
  apertura: string;

  @Matches(HORA, { message: 'La hora de cierre debe tener formato HH:MM' })
  cierre: string;
}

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

  @Transform(({ value }) => {
    const lista = desdeJson(value);
    return Array.isArray(lista) ? plainToInstance(HorarioDto, lista) : lista;
  })
  @IsArray({ message: 'Los horarios son obligatorios' })
  @ArrayMinSize(1, { message: 'Indica al menos un día de atención' })
  @ArrayMaxSize(7)
  @ArrayUnique((h: HorarioDto) => h?.dia, { message: 'Hay días repetidos en los horarios' })
  @ValidateNested({ each: true })
  horarios: HorarioDto[];
}

export class ActualizarLugarDto extends GuardarLugarDto {
  /** Ids de las imágenes actuales que se quitan. */
  @IsOptional()
  @Transform(({ value }) => desdeJson(value))
  @IsArray()
  @IsInt({ each: true })
  eliminar_imagenes?: number[];
}
