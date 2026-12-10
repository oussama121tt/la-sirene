// Commande d'invité : liste blanche stricte. Les prix ne sont jamais reçus
// du client — seuls l'identifiant de variante et la quantité le sont ; le
// reste est relu et recalculé par OrdersService (voir CartService.price).
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsDefined,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateBy,
  ValidateNested,
} from 'class-validator';
import { normalizeTunisianPhone } from '../common/phone.js';
import { GOVERNORATES } from '../settings/governorates.js';

/** Espaces autour retirés, caractères de contrôle retirés. */
const plain = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? value
        .replace(/\r\n/g, '\n')
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .trim()
    : value;

export class OrderItemDto {
  @IsString()
  variantId!: string;
  @IsInt({ message: 'La quantité doit être un entier.' })
  @Min(1, { message: 'La quantité minimale est 1.' })
  @Max(99, { message: 'La quantité maximale est 99.' })
  quantity!: number;
}

export class DeliveryAddressDto {
  @Transform(plain)
  @IsString()
  @MinLength(3, { message: 'Indiquez votre nom et prénom.' })
  @MaxLength(80, { message: 'Nom limité à 80 caractères.' })
  fullName!: string;

  @Transform(({ value }: { value: unknown }) => {
    const text = plain({ value });
    return typeof text === 'string' ? (normalizeTunisianPhone(text) ?? text) : text;
  })
  @ValidateBy({
    name: 'phone',
    validator: {
      validate: (value) => /^[234579]\d{7}$/.test(String(value)),
      defaultMessage: () => 'Numéro invalide : 8 chiffres.',
    },
  })
  phone!: string;

  @IsIn(GOVERNORATES, { message: 'Gouvernorat inconnu.' })
  governorate!: string;

  @Transform(plain)
  @IsString()
  @MinLength(2, { message: 'Indiquez votre ville ou délégation.' })
  @MaxLength(60, { message: 'Ville limitée à 60 caractères.' })
  city!: string;

  @Transform(plain)
  @IsString()
  @MinLength(5, { message: 'Indiquez votre adresse.' })
  @MaxLength(200, { message: 'Adresse limitée à 200 caractères.' })
  address!: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    const text = plain({ value });
    return text === '' ? undefined : text;
  })
  @IsString()
  @MaxLength(300, { message: '300 caractères au maximum.' })
  note?: string;
}

export class CreateOrderDto {
  // L'idempotence vient de l'en-tête Idempotency-Key (voir orders.controller.ts),
  // comme pour /api/stock/* : jamais un champ du corps.
  @IsArray()
  @ArrayNotEmpty({ message: 'Le panier est vide.' })
  @ArrayMaxSize(50, { message: '50 articles différents au maximum.' })
  @ArrayUnique((item: OrderItemDto) => item.variantId, {
    message: 'Un même article ne peut apparaître qu’une fois.',
  })
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items!: OrderItemDto[];

  @IsDefined({ message: 'Adresse de livraison manquante.' })
  @ValidateNested()
  @Type(() => DeliveryAddressDto)
  delivery!: DeliveryAddressDto;

  // Honeypot anti-abus : champ invisible pour une personne, que seul un
  // robot remplit. Toujours vide dans un envoi légitime.
  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    const text = plain({ value });
    if (text === '' || text === undefined) return undefined;
    return typeof text === 'string' ? text.toLowerCase() : text;
  })
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  @MaxLength(254)
  email?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    const text = plain({ value });
    return typeof text === 'string' ? text.toUpperCase() : text;
  })
  @IsString()
  @MaxLength(30)
  couponCode?: string;
}
