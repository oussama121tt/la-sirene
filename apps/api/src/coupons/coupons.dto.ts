import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { CouponType } from '../generated/prisma/client.js';
import { IsMoney } from '../products/money.js';

// null veut dire « aucune valeur » (champ facultatif laissé vide) : ne pas
// le soumettre aux validateurs (IsMoney, IsISO8601…) qui n'acceptent que le
// type attendu, jamais null lui-même.
const given = (_: object, value: unknown) => value !== undefined && value !== null;
const CODE = /^[A-Z0-9]{3,12}$/;
const CODE_ERROR = 'Code de 3 à 12 lettres ou chiffres.';
const code = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export class CreateCouponDto {
  @Transform(code)
  @Matches(CODE, { message: CODE_ERROR })
  code: string;

  @IsIn(Object.values(CouponType), { message: 'Type inconnu.' })
  type: CouponType;

  @IsMoney()
  value: string;

  @ValidateIf(given)
  @IsMoney()
  minSubtotal?: string | null;

  @ValidateIf(given)
  @IsISO8601({}, { message: 'Date invalide.' })
  startsAt?: string | null;

  @ValidateIf(given)
  @IsISO8601({}, { message: 'Date invalide.' })
  endsAt?: string | null;

  @ValidateIf(given)
  @IsInt({ message: 'De 1 à 100 000 utilisations.' })
  @Min(1, { message: 'De 1 à 100 000 utilisations.' })
  @Max(100_000, { message: 'De 1 à 100 000 utilisations.' })
  usageLimit?: number | null;
}

export class UpdateCouponDto {
  @ValidateIf(given)
  @IsMoney()
  value?: string;

  @ValidateIf(given)
  @IsMoney()
  minSubtotal?: string | null;

  @ValidateIf(given)
  @IsISO8601({}, { message: 'Date invalide.' })
  startsAt?: string | null;

  @ValidateIf(given)
  @IsISO8601({}, { message: 'Date invalide.' })
  endsAt?: string | null;

  @ValidateIf(given)
  @IsInt({ message: 'De 1 à 100 000 utilisations.' })
  @Min(1, { message: 'De 1 à 100 000 utilisations.' })
  @Max(100_000, { message: 'De 1 à 100 000 utilisations.' })
  usageLimit?: number | null;

  @ValidateIf(given)
  @IsBoolean({ message: 'Valeur invalide.' })
  active?: boolean;
}

export class CouponsQueryDto {
  @ValidateIf(given)
  @IsString({ message: 'Recherche invalide.' })
  @MaxLength(20, { message: 'Recherche trop longue.' })
  search?: string;
}
