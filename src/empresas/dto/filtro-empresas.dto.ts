import { IsOptional, IsString, MaxLength } from 'class-validator';

export class FiltroEmpresasDto {
  /** Parte del nombre comercial. */
  @IsOptional()
  @IsString()
  @MaxLength(80, { message: 'La búsqueda no puede superar 80 caracteres' })
  buscar?: string;
}
