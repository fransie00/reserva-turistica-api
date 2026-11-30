import { IsEnum, IsOptional, Matches } from 'class-validator';

export class MesDto {
  @IsOptional()
  @Matches(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/, {
    message: 'El mes debe tener formato AAAA-MM',
  })
  mes?: string;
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
