import { HumanCheckDto } from '../common/anti-spam.js';
import { Transform } from 'class-transformer';
import { IsEmail, MaxLength } from 'class-validator';

/** Espaces autour retirés, caractères de contrôle retirés. */
const plain = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? value
        .replace(/\r\n/g, '\n')
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .trim()
    : value;

export class CreateRestockAlertDto extends HumanCheckDto {
  @Transform(({ value }: { value: unknown }) => {
    const text = plain({ value });
    return typeof text === 'string' ? text.toLowerCase() : text;
  })
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  @MaxLength(254)
  email!: string;
}
