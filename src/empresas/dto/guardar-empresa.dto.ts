import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { normalizarRut } from '../../common/utils/rut.util.js';
import { Telefono } from '../../common/validators/telefono.validator.js';
import { IsRut } from '../../common/validators/is-rut.validator.js';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** Crea o actualiza el perfil de la empresa del usuario autenticado. */
export class GuardarEmpresaDto {
  /** RUT comercial (distinto del RUT personal del representante). */
  @Transform(({ value }) => normalizarRut(value))
  @IsRut()
  rut: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre_comercial: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  descripcion?: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  categoria: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  direccion?: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  ciudad: string;

  /** Teléfono de contacto: es el de la cuenta de la empresa. Si no llega, no cambia. */
  @IsOptional()
  @Telefono()
  telefono?: string | null;
}
