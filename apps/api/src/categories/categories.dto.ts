import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { CreateAttributeDto } from '../attributes/attributes.dto.js';
import { CategoryType } from '../generated/prisma/client.js';
import { SLUG_MAX_LENGTH, SLUG_PATTERN } from './slugify.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

// « absent » n'est pas « null » : null ne passe que là où il a un sens.
const given = (_: object, value: unknown) => value !== undefined;
const filled = (_: object, value: unknown) =>
  value !== undefined && value !== null;

const NAME = 'Le nom doit contenir de 2 à 60 caractères.';
const SLUG =
  'Le slug ne contient que des lettres sans accent, des chiffres et des tirets.';
const TYPE = 'Choisissez Technique ou Famille.';

class CategoryFields {
  @ValidateIf(given)
  @Matches(SLUG_PATTERN, { message: SLUG })
  @MaxLength(SLUG_MAX_LENGTH, {
    message: `Le slug ne dépasse pas ${SLUG_MAX_LENGTH} caractères.`,
  })
  slug?: string;

  @ValidateIf(filled)
  @IsString({ message: 'Catégorie parente invalide.' })
  @MaxLength(40, { message: 'Catégorie parente invalide.' })
  parentId?: string | null;

  /** Univers d'une famille de premier niveau (Pêche par défaut). */
  @ValidateIf(filled)
  @IsString({ message: 'Univers invalide.' })
  @MaxLength(40, { message: 'Univers invalide.' })
  universeId?: string | null;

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

export class CreateCategoryDto extends CategoryFields {
  @Transform(trim)
  @Length(2, 60, { message: NAME })
  name: string;

  @IsIn(Object.values(CategoryType), { message: TYPE })
  type: CategoryType;

  /** Familles seulement : créées avec la catégorie, dans la même transaction. */
  @ValidateIf(given)
  @IsArray({ message: 'Liste de caractéristiques invalide.' })
  @ArrayMaxSize(30, { message: '30 caractéristiques au maximum.' })
  @ValidateNested({ each: true, message: 'Caractéristique invalide.' })
  @Type(() => CreateAttributeDto)
  attributes?: CreateAttributeDto[];
}

export class UpdateCategoryDto extends CategoryFields {
  @ValidateIf(given)
  @Transform(trim)
  @Length(2, 60, { message: NAME })
  name?: string;

  @ValidateIf(given)
  @IsIn(Object.values(CategoryType), { message: TYPE })
  type?: CategoryType;
}

/** Toutes les catégories d'un même niveau, dans le nouvel ordre. */
export class ReorderCategoriesDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  ids: string[];
}
