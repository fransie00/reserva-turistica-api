import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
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

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export class SalidasDiaDto {
  /** 1 = lunes ... 7 = domingo */
  @IsInt()
  @Min(1)
  @Max(7)
  dia: number;

  @IsArray()
  @ArrayMinSize(1, { message: 'Cada día necesita al menos una salida' })
  @ArrayMaxSize(48, { message: 'Máximo 48 salidas por día' })
  @ArrayUnique()
  @Matches(HORA, {
    each: true,
    message: 'Las horas de salida deben tener formato HH:MM',
  })
  horas: string[];
}

export class GuardarHorarioDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: 'Ponle un nombre al horario' })
  @MaxLength(80, { message: 'El nombre no puede superar 80 caracteres' })
  nombre: string;

  @IsArray({ message: 'Marca al menos un servicio' })
  @ArrayMinSize(1, { message: 'Marca al menos un servicio' })
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsInt({ each: true, message: 'Servicio no válido' })
  @Min(1, { each: true, message: 'Servicio no válido' })
  @Max(2147483647, { each: true, message: 'Servicio no válido' })
  servicio_ids: number[];

  @IsArray()
  @ArrayMinSize(1, { message: 'Agrega salidas en al menos un día' })
  @ArrayMaxSize(7)
  @ArrayUnique((s: SalidasDiaDto) => s?.dia, { message: 'Hay días repetidos' })
  @ValidateNested({ each: true })
  @Type(() => SalidasDiaDto)
  salidas: SalidasDiaDto[];
}

export class ServicioAplicadoDto {
  @IsInt({ message: 'Servicio no válido' })
  @Min(1, { message: 'Servicio no válido' })
  @Max(2147483647, { message: 'Servicio no válido' })
  servicio_id: number;

  @Matches(FECHA, { message: 'La fecha de inicio es obligatoria' })
  @IsDateString(
    { strict: true },
    { message: 'La fecha de inicio no es válida' },
  )
  desde: string;

  @Matches(FECHA, { message: 'La fecha de término es obligatoria' })
  @IsDateString(
    { strict: true },
    { message: 'La fecha de término no es válida' },
  )
  hasta: string;

  @IsInt({ message: 'Los cupos deben ser un número entero' })
  @Min(1, { message: 'Publica al menos 1 cupo' })
  @Max(10000, { message: 'Los cupos no pueden superar 10000' })
  cupos: number;
}

export class AplicarHorarioDto {
  @IsArray({ message: 'Selecciona al menos un servicio' })
  @ArrayMinSize(1, { message: 'Selecciona al menos un servicio' })
  @ArrayMaxSize(50, { message: 'Máximo 50 servicios a la vez' })
  @ArrayUnique((s: ServicioAplicadoDto) => s?.servicio_id, {
    message: 'Hay servicios repetidos',
  })
  @ValidateNested({ each: true })
  @Type(() => ServicioAplicadoDto)
  servicios: ServicioAplicadoDto[];

  /** Solo cuenta lo que se crearía, sin escribir nada. */
  @IsOptional()
  @IsBoolean()
  simular?: boolean;
}
