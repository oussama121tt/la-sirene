import { Transform } from 'class-transformer';
import { IsString, Length, ValidateBy } from 'class-validator';
import { HumanCheckDto } from '../common/anti-spam.js';
import { toE164 } from '../common/phone.js';

/** Espaces autour retirés, caractères de contrôle retirés (sauf les sauts de ligne). */
const plain = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? value
        .replace(/\r\n/g, '\n')
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .trim()
    : value;

const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;

/** Une adresse e-mail OU un numéro tunisien, normalisé. */
const normalizeContact = ({ value }: { value: unknown }) => {
  const text = plain({ value });
  if (typeof text !== 'string') return text;
  if (text.includes('@')) return text.toLowerCase();
  return toE164(text) ?? text;
};

export class CreateContactDto extends HumanCheckDto {
  @Transform(plain)
  @IsString({ message: 'Indiquez votre nom.' })
  @Length(2, 80, { message: 'Votre nom doit faire entre 2 et 80 caractères.' })
  name!: string;

  @Transform(normalizeContact)
  @ValidateBy({
    name: 'contact',
    validator: {
      validate: (value) =>
        typeof value === 'string' &&
        value.length <= 254 &&
        (EMAIL.test(value) || /^\+216[234579]\d{7}$/.test(value)),
      defaultMessage: () =>
        'Indiquez une adresse e-mail ou un numéro tunisien valide.',
    },
  })
  contact!: string;

  @Transform(plain)
  @IsString({ message: 'Écrivez votre message.' })
  @Length(10, 2000, {
    message: 'Votre message doit faire entre 10 et 2 000 caractères.',
  })
  message!: string;
}
