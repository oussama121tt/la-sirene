import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const integer = ({ value }: { value: unknown }) =>
  typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;

export class PublicProductsQuery {
  @IsOptional()
  @IsString()
  @Matches(slug, { message: 'Catégorie invalide.' })
  category?: string;
  @IsOptional()
  @IsString()
  @Matches(slug, { message: 'Univers invalide.' })
  universe?: string;
  @IsOptional()
  @Transform(({ value }) =>
    (Array.isArray(value) ? value : [value]).flatMap((entry) =>
      typeof entry === 'string' ? entry.split(',') : entry,
    ),
  )
  @IsArray()
  @ArrayMaxSize(20, { message: 'Sélectionnez 20 marques au maximum.' })
  @Matches(slug, { each: true, message: 'Marque invalide.' })
  brand?: string[];
  @IsOptional()
  @IsIn(['true', 'false'], {
    message: 'Le filtre promo doit valoir true ou false.',
  })
  promo?: string;
  @IsOptional()
  @IsIn(['true', 'false'], {
    message: 'Le filtre de stock doit valoir true ou false.',
  })
  inStock?: string;
  @IsOptional()
  @IsIn(['newest', 'price_asc', 'price_desc', 'name'], {
    message: 'Tri invalide.',
  })
  sort?: string;
  @IsOptional()
  @Transform(integer)
  @IsInt({ message: 'La page doit être un entier.' })
  @Min(1, { message: 'La page commence à 1.' })
  page?: number;
  @IsOptional()
  @Transform(integer)
  @IsInt({ message: 'La limite doit être un entier.' })
  @Min(1)
  @Max(48, { message: 'La limite maximale est 48.' })
  limit?: number;
}

export class PublicSlugParam {
  @Matches(slug, {
    message:
      'Le slug ne contient que des lettres minuscules, des chiffres et des tirets.',
  })
  slug!: string;
}

/** « Souvent achetés ensemble » : les produits de la fiche ou du panier. */
export class AssociatedQuery {
  @Transform(({ value }) =>
    (Array.isArray(value) ? value : [value])
      .flatMap((entry) =>
        typeof entry === 'string' ? entry.split(',') : [entry],
      )
      .filter((entry) => entry !== ''),
  )
  @IsArray()
  @ArrayMinSize(1, { message: 'Indiquez au moins un produit.' })
  @ArrayMaxSize(20, { message: '20 produits au maximum.' })
  @Matches(slug, { each: true, message: 'Produit invalide.' })
  slugs!: string[];

  @IsOptional()
  @Transform(integer)
  @IsInt({ message: 'Limite invalide.' })
  @Min(1, { message: 'La limite commence à 1.' })
  @Max(12, { message: 'La limite maximale est 12.' })
  limit?: number;
}
