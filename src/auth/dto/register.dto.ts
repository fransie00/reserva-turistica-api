import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { IsRut } from '../../common/validators/is-rut.validator.js';
import { Telefono } from '../../common/validators/telefono.validator.js';
import { normalizarRut } from '../../common/utils/rut.util.js';

/** Roles permitidos en el registro público. `admin` nunca se puede autoasignar. */
export const ROLES_REGISTRO = ['cliente', 'empresa'] as const;
export type RolRegistro = (typeof ROLES_REGISTRO)[number];

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class RegisterDto {
  @Transform(({ value }) => normalizarRut(value))
  @IsRut()
  rut: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre_completo: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  @MaxLength(72, { message: 'La contraseña no puede superar 72 caracteres' })
  password: string;

  @IsOptional()
  @Telefono()
  telefono?: string | null;

  @IsIn(ROLES_REGISTRO, {
    message: `El rol debe ser uno de: ${ROLES_REGISTRO.join(', ')}`,
  })
  rol: RolRegistro;
}
