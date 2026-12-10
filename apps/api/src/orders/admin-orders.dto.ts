import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { GOVERNORATES } from '../settings/governorates.js';
import { OrderStatus } from '../generated/prisma/client.js';

const given = (_: object, value: unknown) => value !== undefined;
const number = ({ value }: { value: unknown }) =>
  typeof value === 'string' && /^\d{1,6}$/.test(value) ? Number(value) : value;

export const ORDER_PERIODS = ['all', 'today', '7d', '30d'] as const;
export type OrderPeriod = (typeof ORDER_PERIODS)[number];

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

export class OrdersQueryDto extends PageDto {
  @ValidateIf(given)
  @IsString({ message: 'Recherche invalide.' })
  @MaxLength(100, { message: 'Recherche trop longue.' })
  search?: string;

  @ValidateIf(given)
  @IsIn(Object.values(OrderStatus), { message: 'Statut inconnu.' })
  status?: OrderStatus;

  @ValidateIf(given)
  @IsIn(ORDER_PERIODS, { message: 'Période inconnue.' })
  period?: OrderPeriod;

  @ValidateIf(given)
  @IsIn(GOVERNORATES, { message: 'Gouvernorat inconnu.' })
  governorate?: string;
}

const REASONS = [
  'unreachable',
  'customer_cancelled',
  'out_of_stock',
  'wrong_address',
  'other',
] as const;

export class ChangeStatusDto {
  @IsIn(Object.values(OrderStatus), { message: 'Statut inconnu.' })
  to: OrderStatus;

  @ValidateIf(given)
  @IsIn(REASONS, { message: 'Motif inconnu.' })
  reason?: (typeof REASONS)[number];

  @ValidateIf(given)
  @IsString({ message: 'Précision invalide.' })
  @MaxLength(200, { message: '200 caractères au maximum.' })
  note?: string;

  /** Par défaut : remet les articles en stock pour une annulation ou un
   *  retour. Décochable (stock déjà corrigé autrement). */
  @ValidateIf(given)
  restock?: boolean;
}

export class AddNoteDto {
  @IsString({ message: 'Note invalide.' })
  @MaxLength(200, { message: '200 caractères au maximum.' })
  text: string;
}
