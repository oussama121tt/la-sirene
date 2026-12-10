import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { PASSWORD_MAX_LENGTH } from './password.js';

const emailTransform = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

const codeTransform = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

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

  // Code reçu par e-mail, confirmant que ce changement est volontaire.
  @Transform(codeTransform)
  @Matches(/^\d{6}$/, { message: 'Code invalide.' })
  code: string;
}

export class RequestPasswordChangeCodeDto {
  @IsString()
  @MinLength(1)
  @MaxLength(PASSWORD_MAX_LENGTH)
  currentPassword: string;
}

export class ForgotAdminPasswordDto {
  @Transform(emailTransform)
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  email!: string;
}

export class ResetAdminPasswordDto {
  @IsString()
  @MinLength(1)
  @MaxLength(256)
  token!: string;

  @IsString()
  @MaxLength(1024)
  password!: string;

  @IsString()
  @MaxLength(1024)
  confirmPassword!: string;
}
