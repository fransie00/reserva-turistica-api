import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ContrasenaSegura } from '../../common/validators/contrasena.validator.js';

export class OlvidePasswordDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  email: string;
}

export class EnlaceRecuperacionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  token: string;
}

export class RestablecerPasswordDto extends EnlaceRecuperacionDto {
  @ContrasenaSegura()
  password: string;
}
