import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class EliminarHorarioDto {
  /** Obligatorio si hay reservas pendientes o aceptadas: lo verá cada cliente. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(500, { message: 'El motivo no puede superar 500 caracteres' })
  motivo?: string;
}
