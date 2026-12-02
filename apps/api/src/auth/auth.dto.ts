import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { PASSWORD_MAX_LENGTH } from './password.js';

export class LoginDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email: string;

  // Pas de règles de composition ici : elles renseigneraient un attaquant.
  @IsString()
  @MinLength(1)
  @MaxLength(PASSWORD_MAX_LENGTH)
  password: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  @MaxLength(PASSWORD_MAX_LENGTH)
  currentPassword: string;

  // Les règles sont vérifiées par le service, avec un message en français.
  @IsString()
  @MaxLength(1024)
  newPassword: string;

  // Comparé au nouveau mot de passe par le service.
  @IsString()
  @MaxLength(1024)
  confirmPassword: string;
}
