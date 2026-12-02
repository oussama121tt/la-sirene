import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { SLUG_MAX_LENGTH, SLUG_PATTERN } from '../categories/slugify.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const given = (_: object, value: unknown) => value !== undefined;

const NAME = 'Le nom doit contenir de 2 à 60 caractères.';
const SLUG =
  'Le slug ne contient que des lettres sans accent, des chiffres et des tirets.';

class BrandFields {
  @ValidateIf(given)
  @Matches(SLUG_PATTERN, { message: SLUG })
  @MaxLength(SLUG_MAX_LENGTH, {
    message: `Le slug ne dépasse pas ${SLUG_MAX_LENGTH} caractères.`,
  })
  slug?: string;

  @ValidateIf(given)
  @IsBoolean({ message: 'Valeur invalide.' })
  isActive?: boolean;
}

export class CreateBrandDto extends BrandFields {
  @Transform(trim)
  @Length(2, 60, { message: NAME })
  name: string;
}

export class UpdateBrandDto extends BrandFields {
  @ValidateIf(given)
  @Transform(trim)
  @Length(2, 60, { message: NAME })
  name?: string;
}

/** Toutes les marques, dans le nouvel ordre d'affichage. */
export class ReorderBrandsDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  ids: string[];
}
