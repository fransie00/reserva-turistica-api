import { IsDateString, IsEnum, IsInt, Matches, Max, Min } from 'class-validator';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export class PublicarBloqueDto {
  @IsInt({ message: 'Selecciona un servicio' })
  @Min(1, { message: 'Selecciona un servicio' })
  @Max(2147483647, { message: 'Selecciona un servicio' })
  servicio_id: number;

  @Matches(FECHA, { message: 'La fecha es obligatoria' })
  @IsDateString({ strict: true }, { message: 'La fecha no es válida' })
  fecha: string;

  @Matches(HORA, { message: 'La hora de inicio debe tener formato HH:MM' })
  hora_inicio: string;

  @Matches(HORA, { message: 'La hora de término debe tener formato HH:MM' })
  hora_fin: string;

  @IsInt({ message: 'Los cupos deben ser un número entero' })
  @Min(1, { message: 'Publica al menos 1 cupo' })
  @Max(10000, { message: 'Los cupos no pueden superar 10000' })
  cupos: number;
}

/** `completo` no se elige: lo pone el sistema al agotarse los cupos. */
export enum EstadoPublicacion {
  disponible = 'disponible',
  cerrado = 'cerrado',
}

export class CambiarEstadoBloqueDto {
  @IsEnum(EstadoPublicacion, { message: 'Estado no válido' })
  estado: EstadoPublicacion;
}
