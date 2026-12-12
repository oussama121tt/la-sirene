// Paramètres acceptés par la recherche (liste blanche).
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PRICE = /^\d{1,6}(?:[.,]\d{1,3})?$/;
const TOO_LONG = 'La recherche est limitée à 100 caractères.';

export const SORT_VALUES = [
  'relevance',
  'newest',
  'price_asc',
  'price_desc',
  'name',
] as const;

const integer = ({ value }: { value: unknown }) =>
  typeof value === 'string' && /^\d{1,6}$/.test(value) ? Number(value) : value;

/** « a,b » ou « brand=a&brand=b ». */
const list = ({ value }: { value: unknown }) =>
  (Array.isArray(value) ? value : [value]).flatMap((entry) =>
    typeof entry === 'string' ? entry.split(',') : [entry],
  );

export class SearchQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100, { message: TOO_LONG })
  q?: string;

  @IsOptional()
  @IsString()
  @Matches(SLUG, { message: 'Catégorie invalide.' })
  category?: string;

  @IsOptional()
  @Transform(list)
  @ArrayMaxSize(5, { message: 'Cinq univers au maximum.' })
  @Matches(SLUG, { each: true, message: 'Univers invalide.' })
  universe?: string[];

  @IsOptional()
  @Transform(list)
  @ArrayMaxSize(20, { message: 'Vingt marques au maximum.' })
  @Matches(SLUG, { each: true, message: 'Marque invalide.' })
  brand?: string[];

  @IsOptional()
  @Transform(list)
  @ArrayMaxSize(20, { message: 'Vingt techniques au maximum.' })
  @Matches(SLUG, { each: true, message: 'Technique invalide.' })
  technique?: string[];

  @IsOptional()
  @Transform(list)
  @ArrayMaxSize(20, { message: 'Vingt sous-familles au maximum.' })
  @Matches(SLUG, { each: true, message: 'Sous-famille invalide.' })
  subfamily?: string[];

  /** « false » : seulement le total, sans les facettes (compteur de filtres). */
  @IsOptional()
  @IsIn(['true', 'false'], { message: 'facets vaut « true » ou « false ».' })
  facets?: string;

  @IsOptional()
  @IsIn(['true', 'false'], { message: 'promo vaut « true » ou « false ».' })
  promo?: string;

  @IsOptional()
  @IsIn(['true', 'false'], { message: 'inStock vaut « true » ou « false ».' })
  inStock?: string;

  @IsOptional()
  @Matches(PRICE, { message: 'Prix minimum invalide.' })
  priceMin?: string;

  @IsOptional()
  @Matches(PRICE, { message: 'Prix maximum invalide.' })
  priceMax?: string;

  @IsOptional()
  @IsIn(SORT_VALUES, { message: 'Tri invalide.' })
  sort?: (typeof SORT_VALUES)[number];

  @IsOptional()
  @Transform(integer)
  @IsInt({ message: 'Page invalide.' })
  @Min(1, { message: 'La page commence à 1.' })
  @Max(1000, { message: 'Page trop grande.' })
  page?: number;

  @IsOptional()
  @Transform(integer)
  @IsInt({ message: 'Limite invalide.' })
  @Min(1, { message: 'La limite commence à 1.' })
  @Max(48, { message: 'La limite maximale est 48.' })
  limit?: number;
}

export class SuggestQueryDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Saisissez au moins deux caractères.' })
  @MinLength(2, { message: 'Saisissez au moins deux caractères.' })
  @MaxLength(100, { message: TOO_LONG })
  q!: string;
}
