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
const filled = (_: object, value: unknown) =>
  value !== undefined && value !== null;

const NAME = 'Le nom doit contenir de 2 à 60 caractères.';

class UniverseFields {
  @ValidateIf(given)
  @Matches(SLUG_PATTERN, {
    message:
      'Le slug ne contient que des lettres sans accent, des chiffres et des tirets.',
  })
  @MaxLength(SLUG_MAX_LENGTH, { message: 'Le slug est trop long.' })
  slug?: string;

  @ValidateIf(filled)
  @Transform(trim)
  @IsString({ message: 'Introduction invalide.' })
  @MaxLength(1000, {
    message: 'L’introduction ne dépasse pas 1 000 caractères.',
  })
  intro?: string | null;

  @ValidateIf(given)
  @IsBoolean({ message: 'Valeur invalide.' })
  isActive?: boolean;
}

export class CreateUniverseDto extends UniverseFields {
  @Transform(trim)
  @Length(2, 60, { message: NAME })
  name: string;
}

export class UpdateUniverseDto extends UniverseFields {
  @ValidateIf(given)
  @Transform(trim)
  @Length(2, 60, { message: NAME })
  name?: string;
}

export class ReorderUniversesDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  ids: string[];
}
