// Comptes clients : liste blanche stricte, même convention que orders.dto.ts.
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateBy,
} from 'class-validator';
import { normalizeTunisianPhone } from '../common/phone.js';
import { GOVERNORATES } from '../settings/governorates.js';

const plain = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? value
        .replace(/\r\n/g, '\n')
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .trim()
    : value;

const phoneTransform = ({ value }: { value: unknown }) => {
  const text = plain({ value });
  return typeof text === 'string' ? (normalizeTunisianPhone(text) ?? text) : text;
};

const PhoneField = () =>
  ValidateBy({
    name: 'phone',
    validator: {
      validate: (value) => /^[234579]\d{7}$/.test(String(value)),
      defaultMessage: () => 'Numéro invalide : 8 chiffres.',
    },
  });

export class StartOtpDto {
  @Transform(phoneTransform)
  @PhoneField()
  phone!: string;
}

export class VerifyOtpDto {
  @Transform(phoneTransform)
  @PhoneField()
  phone!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/\D/g, '').slice(0, 6) : value,
  )
  @ValidateBy({
    name: 'code',
    validator: {
      validate: (value) => /^\d{6}$/.test(String(value)),
      defaultMessage: () => 'Code invalide : 6 chiffres.',
    },
  })
  code!: string;
}

export class UpdateProfileDto {
  @Transform(plain)
  @IsOptional()
  @IsString()
  @MinLength(3, { message: 'Indiquez votre nom et prénom.' })
  @MaxLength(80, { message: 'Nom limité à 80 caractères.' })
  fullName?: string;

  @Transform(({ value }: { value: unknown }) => {
    const text = plain({ value });
    return text === '' ? null : text;
  })
  @IsOptional()
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  email?: string | null;
}

export class AddressDto {
  @Transform(plain)
  @IsOptional()
  @IsString()
  @MaxLength(40, { message: 'Intitulé limité à 40 caractères.' })
  label?: string | null;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @Transform(plain)
  @IsString()
  @MinLength(3, { message: 'Indiquez votre nom et prénom.' })
  @MaxLength(80, { message: 'Nom limité à 80 caractères.' })
  fullName!: string;

  @Transform(phoneTransform)
  @PhoneField()
  phone!: string;

  @ValidateBy({
    name: 'governorate',
    validator: {
      validate: (value) => GOVERNORATES.includes(value as never),
      defaultMessage: () => 'Gouvernorat inconnu.',
    },
  })
  governorate!: string;

  @Transform(plain)
  @IsString()
  @MinLength(2, { message: 'Ville manquante.' })
  @MaxLength(60, { message: 'Ville limitée à 60 caractères.' })
  city!: string;

  @Transform(plain)
  @IsString()
  @MinLength(5, { message: 'Adresse trop courte.' })
  @MaxLength(200, { message: 'Adresse limitée à 200 caractères.' })
  address!: string;

  @Transform(plain)
  @IsOptional()
  @IsString()
  @MaxLength(200, { message: 'Note limitée à 200 caractères.' })
  note?: string;
}
