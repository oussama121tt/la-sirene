import { IsIn, Matches, ValidateIf } from 'class-validator';
import { ProductStatus } from '../generated/prisma/client.js';

const given = (_: object, value: unknown) => value !== undefined;
const ID = /^[\w-]{1,40}$/;
const ID_ERROR = 'Identifiant invalide.';

export class CatalogExportDto {
  @ValidateIf(given)
  @IsIn(Object.values(ProductStatus), { message: 'Statut inconnu.' })
  status?: ProductStatus;

  @ValidateIf(given)
  @Matches(ID, { message: ID_ERROR })
  familyId?: string;

  @ValidateIf(given)
  @Matches(ID, { message: ID_ERROR })
  brandId?: string;
}

export class TemplateDto {
  @Matches(ID, { message: 'Choisissez une famille.' })
  familyId: string;
}

export class ConfirmDto {
  /** Appliquer la colonne Stock aux variantes existantes. */
  @ValidateIf(given)
  @IsIn(['true', 'false'], { message: 'Valeur invalide.' })
  updateStock?: 'true' | 'false';
}
