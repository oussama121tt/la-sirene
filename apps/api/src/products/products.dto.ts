import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsObject,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateBy,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { SLUG_MAX_LENGTH, SLUG_PATTERN } from '../categories/slugify.js';
import { Availability, ProductStatus } from '../generated/prisma/client.js';
import { IsMoney } from './money.js';
import { isValidEan, SKU_MAX_LENGTH, SKU_PATTERN } from './rules.js';

const given = (_: object, value: unknown) => value !== undefined;
const filled = (_: object, value: unknown) =>
  value !== undefined && value !== null;

/** Une seule ligne, sans caractère de contrôle (PostgreSQL refuse le nul). */
const singleLine = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? // oxlint-disable-next-line no-control-regex
      value.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim()
    : value;
/** Chaîne vide : le champ est effacé. */
const orNull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') {
    return value;
  }
  return value.trim() === '' ? null : value.trim();
};
/** Texte simple : fins de ligne unifiées, caractères de contrôle retirés. */
const plainText = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') {
    return value;
  }
  const text = value
    .replace(/\r\n?/g, '\n')
    // oxlint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '')
    .trim();
  return text === '' ? null : text;
};

// Une balise, un commentaire ou une instruction. « < 5 g » reste permis.
const HTML = /<\/?[a-z]|<!|<\?/i;
const NoHtml = () =>
  ValidateBy({
    name: 'noHtml',
    validator: {
      validate: (value) => typeof value !== 'string' || !HTML.test(value),
      defaultMessage: () => 'Le HTML n’est pas accepté : texte simple.',
    },
  });

const Ean = () =>
  ValidateBy({
    name: 'ean',
    validator: {
      validate: (value) => typeof value === 'string' && isValidEan(value),
      defaultMessage: () =>
        'Code-barres EAN invalide (8 ou 13 chiffres, clé de contrôle vérifiée).',
    },
  });

/** Valeurs de caractéristiques : le détail est contrôlé par le service. */
const AttributeObject = () =>
  ValidateBy({
    name: 'attributeObject',
    validator: {
      validate: (value) =>
        typeof value === 'object' &&
        value !== null &&
        Object.keys(value).length <= 100,
      defaultMessage: () => 'Caractéristiques invalides.',
    },
  });

const NAME = 'Le nom doit contenir de 2 à 120 caractères.';
const SLUG =
  'Le slug ne contient que des lettres sans accent, des chiffres et des tirets.';
const SKU = `Le SKU contient des majuscules, des chiffres et des tirets (${SKU_MAX_LENGTH} caractères au maximum).`;
const QUANTITY = 'Saisissez un entier de 0 à 100 000.';
const UPDATED_AT = 'Rechargez la page : date de modification manquante.';
const ID = 'Identifiant invalide.';

class VariantFields {
  /** Vide : proposé automatiquement. */
  @ValidateIf(filled)
  @Transform(({ value }) => {
    if (typeof value !== 'string') {
      return value;
    }
    return value.trim() === '' ? undefined : value.trim().toUpperCase();
  })
  @ValidateIf(filled)
  @Matches(SKU_PATTERN, { message: SKU })
  @MaxLength(SKU_MAX_LENGTH, { message: SKU })
  sku?: string;

  @Transform(orNull)
  @ValidateIf(filled)
  @Ean()
  ean?: string | null;

  @ValidateIf(filled)
  @IsMoney()
  price?: string | null;

  @ValidateIf(filled)
  @IsMoney()
  compareAtPrice?: string | null;

  /** Lu et modifié par ADMIN seulement. */
  @ValidateIf(filled)
  @IsMoney()
  costPrice?: string | null;

  @ValidateIf(given)
  @IsInt({ message: QUANTITY })
  @Min(0, { message: QUANTITY })
  @Max(100_000, { message: QUANTITY })
  lowStockThreshold?: number;

  @ValidateIf(given)
  @IsIn(Object.values(Availability), { message: 'Disponibilité inconnue.' })
  availability?: Availability;

  @ValidateIf(given)
  @IsObject({ message: 'Caractéristiques invalides.' })
  @AttributeObject()
  attributes?: Record<string, unknown>;

  @ValidateIf(given)
  @IsBoolean({ message: 'Valeur invalide.' })
  isActive?: boolean;
}

export class NewVariantDto extends VariantFields {
  /** À la création seulement : le stock se gère ensuite à part. */
  @ValidateIf(given)
  @IsInt({ message: QUANTITY })
  @Min(0, { message: QUANTITY })
  @Max(100_000, { message: QUANTITY })
  initialStock?: number;
}

/** La variante d'un produit sans déclinaison, modifiée avec lui. */
export class DefaultVariantDto extends VariantFields {}

class ProductFields {
  @ValidateIf(given)
  @Matches(SLUG_PATTERN, { message: SLUG })
  @MaxLength(SLUG_MAX_LENGTH, {
    message: `Le slug ne dépasse pas ${SLUG_MAX_LENGTH} caractères.`,
  })
  slug?: string;

  @Transform(plainText)
  @ValidateIf(filled)
  @IsString({ message: 'Texte invalide.' })
  @MaxLength(300, { message: '300 caractères au maximum.' })
  @NoHtml()
  shortDescription?: string | null;

  @Transform(plainText)
  @ValidateIf(filled)
  @IsString({ message: 'Texte invalide.' })
  @MaxLength(5000, { message: '5 000 caractères au maximum.' })
  @NoHtml()
  description?: string | null;

  @Transform(orNull)
  @ValidateIf(filled)
  @IsString({ message: ID })
  @MaxLength(40, { message: ID })
  brandId?: string | null;

  @ValidateIf(given)
  @IsObject({ message: 'Caractéristiques invalides.' })
  @AttributeObject()
  attributes?: Record<string, unknown>;
}

const Categories = () => (target: object, key: string) => {
  IsArray({ message: 'Choisissez une famille.' })(target, key);
  ArrayMaxSize(30, { message: 'Trop de catégories.' })(target, key);
  ArrayUnique({ message: 'Catégorie en double.' })(target, key);
  IsString({ each: true, message: ID })(target, key);
  MaxLength(40, { each: true, message: ID })(target, key);
};

export class CreateProductDto extends ProductFields {
  @Transform(singleLine)
  @Length(2, 120, { message: NAME })
  @NoHtml()
  name: string;

  /** Exactement une famille, et les techniques. */
  @Categories()
  categoryIds: string[];

  @IsArray({ message: 'Variantes invalides.' })
  @ArrayNotEmpty({ message: 'Un produit a au moins une variante.' })
  @ArrayMaxSize(100, { message: '100 variantes au maximum.' })
  @IsObject({ each: true, message: 'Variante invalide.' })
  @ValidateNested({ each: true, message: 'Variante invalide.' })
  @Type(() => NewVariantDto)
  variants: NewVariantDto[];
}

/** La date reçue à la lecture : refus si le produit a changé depuis. */
export class VersionDto {
  @IsISO8601({}, { message: UPDATED_AT })
  updatedAt: string;
}

export class UpdateProductDto extends ProductFields {
  @IsISO8601({}, { message: UPDATED_AT })
  updatedAt: string;

  @ValidateIf(given)
  @Transform(singleLine)
  @Length(2, 120, { message: NAME })
  @NoHtml()
  name?: string;

  @ValidateIf(given)
  @Categories()
  categoryIds?: string[];

  /** Refusé si le produit a plusieurs variantes. */
  @ValidateIf(given)
  @IsObject({ message: 'Variante invalide.' })
  @ValidateNested({ message: 'Variante invalide.' })
  @Type(() => DefaultVariantDto)
  defaultVariant?: DefaultVariantDto;
}

export class FamilyPreviewDto {
  @IsString({ message: ID })
  @MaxLength(40, { message: ID })
  familyId: string;
}

export class StatusDto extends VersionDto {
  @IsIn(Object.values(ProductStatus), { message: 'Statut inconnu.' })
  status: ProductStatus;
}

export class AddVariantDto extends NewVariantDto {
  @IsISO8601({}, { message: UPDATED_AT })
  updatedAt: string;
}

/** Pas de stock ici : la liste blanche refuse « stock » et « initialStock ». */
export class UpdateVariantDto extends VariantFields {
  @IsISO8601({}, { message: UPDATED_AT })
  updatedAt: string;
}

export class ReorderVariantsDto extends VersionDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  ids: string[];
}

const number = ({ value }: { value: unknown }) =>
  typeof value === 'string' && /^\d{1,6}$/.test(value) ? Number(value) : value;

export const SORTS = ['date', 'name', 'price', 'stock'] as const;

export class ListProductsDto {
  @ValidateIf(given)
  @Transform(number)
  @IsInt({ message: 'Page invalide.' })
  @Min(1, { message: 'Page invalide.' })
  page?: number;

  @ValidateIf(given)
  @Transform(number)
  @IsInt({ message: 'De 1 à 100 par page.' })
  @Min(1, { message: 'De 1 à 100 par page.' })
  @Max(100, { message: 'De 1 à 100 par page.' })
  pageSize?: number;

  @ValidateIf(given)
  @IsString({ message: 'Recherche invalide.' })
  @MaxLength(100, { message: 'Recherche trop longue.' })
  search?: string;

  @ValidateIf(given)
  @IsIn(Object.values(ProductStatus), { message: 'Statut inconnu.' })
  status?: ProductStatus;

  @ValidateIf(given)
  @Matches(/^[\w-]{1,40}$/, { message: ID })
  familyId?: string;

  @ValidateIf(given)
  @Matches(/^[\w-]{1,40}$/, { message: ID })
  techniqueId?: string;

  @ValidateIf(given)
  @Matches(/^[\w-]{1,40}$/, { message: ID })
  brandId?: string;

  /** Produits créés ou modifiés par un import. */
  @ValidateIf(given)
  @Matches(/^[\w-]{1,40}$/, { message: ID })
  importId?: string;

  @ValidateIf(given)
  @IsIn(['true', 'false'], { message: 'Valeur invalide.' })
  lowStock?: 'true' | 'false';

  @ValidateIf(given)
  @IsIn(['true', 'false'], { message: 'Valeur invalide.' })
  outOfStock?: 'true' | 'false';

  @ValidateIf(given)
  @IsIn(SORTS, { message: 'Tri inconnu.' })
  sort?: (typeof SORTS)[number];

  @ValidateIf(given)
  @IsIn(['asc', 'desc'], { message: 'Ordre inconnu.' })
  order?: 'asc' | 'desc';
}
