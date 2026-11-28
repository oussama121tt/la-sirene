import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { StockMovementReason } from '../generated/prisma/client.js';
import { IsMoney } from '../products/money.js';

const given = (_: object, value: unknown) => value !== undefined;
const filled = (_: object, value: unknown) =>
  value !== undefined && value !== null;

/** Une ligne, sans caractère de contrôle ; vide devient null. */
const text = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') {
    return value;
  }
  // oxlint-disable-next-line no-control-regex
  const clean = value.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim();
  return clean === '' ? null : clean;
};
const number = ({ value }: { value: unknown }) =>
  typeof value === 'string' && /^\d{1,6}$/.test(value) ? Number(value) : value;

const ID = /^[\w-]{1,40}$/;
const ID_ERROR = 'Identifiant invalide.';
const QUANTITY = 'Saisissez une quantité de 1 à 10 000.';
const NOTE = '300 caractères au maximum.';
const DATE = 'Date attendue au format AAAA-MM-JJ.';

export const MOTIFS = [
  'INVENTORY',
  'BREAKAGE',
  'LOSS',
  'ENTRY_ERROR',
  'OTHER',
] as const;

class NoteDto {
  @Transform(text)
  @ValidateIf(filled)
  @IsString({ message: NOTE })
  @MaxLength(300, { message: NOTE })
  note?: string | null;
}

export class ReceptionLineDto {
  @Matches(ID, { message: ID_ERROR })
  variantId: string;

  @IsInt({ message: QUANTITY })
  @Min(1, { message: QUANTITY })
  @Max(10_000, { message: QUANTITY })
  quantity: number;

  /** ADMIN seulement. */
  @ValidateIf(filled)
  @IsMoney()
  costPrice?: string | null;

  /** Reporte ce prix d'achat sur la variante. ADMIN seulement. */
  @ValidateIf(given)
  @IsBoolean({ message: 'Valeur invalide.' })
  updateCostPrice?: boolean;
}

export class ReceptionDto extends NoteDto {
  @IsArray({ message: 'Lignes invalides.' })
  @ArrayNotEmpty({ message: 'Ajoutez au moins une ligne.' })
  @ArrayMaxSize(200, { message: '200 lignes au maximum.' })
  @ValidateNested({ each: true, message: 'Ligne invalide.' })
  @Type(() => ReceptionLineDto)
  lines: ReceptionLineDto[];

  @Transform(text)
  @ValidateIf(filled)
  @IsString({ message: '60 caractères au maximum.' })
  @MaxLength(60, { message: '60 caractères au maximum.' })
  reference?: string | null;
}

export class AdjustmentDto extends NoteDto {
  @Matches(ID, { message: ID_ERROR })
  variantId: string;

  @IsIn(MOTIFS, { message: 'Choisissez un motif.' })
  motif: (typeof MOTIFS)[number];

  /** Exactement l'un des deux : écart, ou quantité comptée. */
  @ValidateIf(given)
  @IsInt({ message: 'Saisissez un entier de −10 000 à 10 000.' })
  @Min(-10_000, { message: 'Saisissez un entier de −10 000 à 10 000.' })
  @Max(10_000, { message: 'Saisissez un entier de −10 000 à 10 000.' })
  delta?: number;

  @ValidateIf(given)
  @IsInt({ message: 'Saisissez une quantité de 0 à 100 000.' })
  @Min(0, { message: 'Saisissez une quantité de 0 à 100 000.' })
  @Max(100_000, { message: 'Saisissez une quantité de 0 à 100 000.' })
  counted?: number;
}

export class ReturnDto extends NoteDto {
  @Matches(ID, { message: ID_ERROR })
  variantId: string;

  @IsInt({ message: QUANTITY })
  @Min(1, { message: QUANTITY })
  @Max(10_000, { message: QUANTITY })
  quantity: number;
}

class PageDto {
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
}

export class StockQueryDto extends PageDto {
  @ValidateIf(given)
  @IsString({ message: 'Recherche invalide.' })
  @MaxLength(100, { message: 'Recherche trop longue.' })
  search?: string;

  @ValidateIf(given)
  @IsIn(['true', 'false'], { message: 'Valeur invalide.' })
  lowStock?: 'true' | 'false';

  @ValidateIf(given)
  @IsIn(['true', 'false'], { message: 'Valeur invalide.' })
  outOfStock?: 'true' | 'false';

  @ValidateIf(given)
  @Matches(ID, { message: ID_ERROR })
  familyId?: string;

  @ValidateIf(given)
  @Matches(ID, { message: ID_ERROR })
  brandId?: string;

  @ValidateIf(given)
  @IsIn(['stock', 'name'], { message: 'Tri inconnu.' })
  sort?: 'stock' | 'name';

  @ValidateIf(given)
  @IsIn(['asc', 'desc'], { message: 'Ordre inconnu.' })
  order?: 'asc' | 'desc';
}

export class LookupDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Matches(/^[\w-]{1,40}$/, { message: 'Code invalide.' })
  code: string;
}

export class MovementsQueryDto extends PageDto {
  @ValidateIf(given)
  @Matches(ID, { message: ID_ERROR })
  productId?: string;

  @ValidateIf(given)
  @Matches(ID, { message: ID_ERROR })
  variantId?: string;

  @ValidateIf(given)
  @IsIn(Object.values(StockMovementReason), { message: 'Raison inconnue.' })
  reason?: StockMovementReason;

  @ValidateIf(given)
  @Matches(ID, { message: ID_ERROR })
  actorId?: string;

  /** Jours inclus, à l'heure de Tunis. */
  @ValidateIf(given)
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: DATE })
  from?: string;

  @ValidateIf(given)
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: DATE })
  to?: string;
}

export class NotificationsQueryDto extends PageDto {}
