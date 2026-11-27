import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { AttributeLevel, AttributeType } from '../generated/prisma/client.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
// « 4,20 » devient 4.2 ; une chaîne vide efface la borne.
const decimal = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') {
    return value;
  }
  const text = value.trim().replace(',', '.');
  return text === ''
    ? null
    : /^-?\d+(\.\d+)?$/.test(text)
      ? Number(text)
      : text;
};
const given = (_: object, value: unknown) => value !== undefined;
const filled = (_: object, value: unknown) =>
  value !== undefined && value !== null;

const LABEL = 'Le libellé doit contenir de 2 à 60 caractères.';
const OPTION = 'Chaque option contient de 1 à 60 caractères.';
const BOUND = 'Saisissez un nombre (3 décimales au maximum).';
const BOUND_RULES = { maxDecimalPlaces: 3 };

export class OptionDto {
  /** Présent pour une option existante : elle garde ses valeurs. */
  @ValidateIf(given)
  @IsString({ message: OPTION })
  @MaxLength(80, { message: OPTION })
  id?: string;

  @Transform(trim)
  @Length(1, 60, { message: OPTION })
  label: string;
}

class AttributeFields {
  @ValidateIf(filled)
  @Transform(trim)
  @IsString({ message: 'Unité invalide.' })
  @MaxLength(10, { message: 'L’unité ne dépasse pas 10 caractères.' })
  unit?: string | null;

  @ValidateIf(filled)
  @Transform(decimal)
  @IsNumber(BOUND_RULES, { message: BOUND })
  @Min(-999_999_999, { message: BOUND })
  @Max(999_999_999, { message: BOUND })
  min?: number | null;

  @ValidateIf(filled)
  @Transform(decimal)
  @IsNumber(BOUND_RULES, { message: BOUND })
  @Min(-999_999_999, { message: BOUND })
  @Max(999_999_999, { message: BOUND })
  max?: number | null;

  @ValidateIf(given)
  @IsInt({ message: 'De 0 à 3 décimales.' })
  @Min(0, { message: 'De 0 à 3 décimales.' })
  @Max(3, { message: 'De 0 à 3 décimales.' })
  decimals?: number;

  @ValidateIf(given)
  @IsArray({ message: 'Liste d’options invalide.' })
  @ArrayMaxSize(50, { message: '50 options au maximum.' })
  @ValidateNested({ each: true, message: OPTION })
  @Type(() => OptionDto)
  options?: OptionDto[];

  @ValidateIf(given)
  @IsBoolean({ message: 'Valeur invalide.' })
  filterable?: boolean;

  @ValidateIf(given)
  @IsBoolean({ message: 'Valeur invalide.' })
  required?: boolean;
}

const TYPE = 'Choisissez un type.';
const LEVEL = 'Choisissez Produit ou Variante.';

// La clé n'est pas un champ : elle est générée, et la liste blanche la refuse.
export class CreateAttributeDto extends AttributeFields {
  @Transform(trim)
  @Length(2, 60, { message: LABEL })
  label: string;

  @IsIn(Object.values(AttributeType), { message: TYPE })
  type: AttributeType;

  @IsIn(Object.values(AttributeLevel), { message: LEVEL })
  level: AttributeLevel;
}

export class UpdateAttributeDto extends AttributeFields {
  @ValidateIf(given)
  @Transform(trim)
  @Length(2, 60, { message: LABEL })
  label?: string;

  @ValidateIf(given)
  @IsIn(Object.values(AttributeType), { message: TYPE })
  type?: AttributeType;

  @ValidateIf(given)
  @IsIn(Object.values(AttributeLevel), { message: LEVEL })
  level?: AttributeLevel;
}

export class ReorderAttributesDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  ids: string[];
}
