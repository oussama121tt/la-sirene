// Réglages de la boutique : liste blanche stricte, texte brut seulement.
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateBy,
} from 'class-validator';
import { toE164 } from '../common/phone.js';
import { CTA_LABEL_MAX, isInternalLink, isSocialUrl } from './home-config.js';
import { GOVERNORATES } from './governorates.js';

const FEE_PATTERN = /^\d{1,6}(\.\d{1,3})?$/;
const FEE_ERROR =
  'Saisissez un montant de 0 à 999 999 DT, 3 décimales au plus (ex. « 7,000 »).';

export const isFee = (value: unknown): boolean =>
  typeof value === 'string' && FEE_PATTERN.test(value);

const IsFee = () =>
  ValidateBy({
    name: 'fee',
    validator: { validate: isFee, defaultMessage: () => FEE_ERROR },
  });

/** Texte brut : espaces autour retirés, caractères de contrôle retirés, vide = absent. */
const plain = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const text = value
    .replace(/\r\n/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
  return text === '' ? null : text;
};

const MAX_SHORT = 'Trop long : 300 caractères au maximum.';
const MAX_LONG = 'Trop long : 4 000 caractères au maximum.';

export class UpdateSettingsDto {
  @Transform(plain)
  @IsString({ message: 'Le nom de la boutique est obligatoire.' })
  @MaxLength(80, { message: 'Le nom est limité à 80 caractères.' })
  name: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    const text = plain({ value });
    return typeof text === 'string' ? (toE164(text) ?? text) : text;
  })
  @ValidateBy({
    name: 'phone',
    validator: {
      validate: (value) => /^\+216[234579]\d{7}$/.test(String(value)),
      defaultMessage: () => 'Numéro tunisien invalide (+216 et 8 chiffres).',
    },
  })
  phone?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(300, { message: MAX_SHORT })
  address?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(500, { message: 'Trop long : 500 caractères au maximum.' })
  hours?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(4000, { message: MAX_LONG })
  deliveryTimes?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(4000, { message: MAX_LONG })
  returnsPolicy?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(4000, { message: MAX_LONG })
  about?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsFee()
  defaultFee?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsFee()
  freeAbove?: string | null;

  // Anti-abus : commande refusée au-delà de ce montant (vide = aucune limite).
  @IsOptional()
  @Transform(plain)
  @IsFee()
  maxOrderAmount?: string | null;

  // Pages légales : informations à remplir, puis textes de remplacement.
  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(300, { message: MAX_SHORT })
  legalName?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(300, { message: MAX_SHORT })
  taxId?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(300, { message: MAX_SHORT })
  tradeRegister?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  @MaxLength(254, { message: MAX_SHORT })
  legalEmail?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(300, { message: MAX_SHORT })
  publisherName?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(300, { message: MAX_SHORT })
  hostName?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(300, { message: MAX_SHORT })
  hostAddress?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(300, { message: MAX_SHORT })
  hostPhone?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(300, { message: MAX_SHORT })
  returnDelay?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(300, { message: MAX_SHORT })
  jurisdiction?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(300, { message: MAX_SHORT })
  retentionOrders?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(300, { message: MAX_SHORT })
  retentionAccounts?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(300, { message: MAX_SHORT })
  retentionReviews?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(30000, { message: 'Trop long : 30 000 caractères au maximum.' })
  cgvText?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(30000, { message: 'Trop long : 30 000 caractères au maximum.' })
  mentionsText?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(30000, { message: 'Trop long : 30 000 caractères au maximum.' })
  privacyText?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(30000, { message: 'Trop long : 30 000 caractères au maximum.' })
  cookiesText?: string | null;

  // Bannière de l'accueil.
  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(80, { message: 'Trop long : 80 caractères au maximum.' })
  heroTitle?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(80, { message: 'Trop long : 80 caractères au maximum.' })
  heroSlogan?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(200, { message: 'Trop long : 200 caractères au maximum.' })
  heroText?: string | null;

  @IsOptional()
  @Transform(plain)
  @IsString()
  @MaxLength(30, { message: 'Le texte du bouton est limité à 30 caractères.' })
  heroCtaLabel?: string | null;

  @IsOptional()
  @Transform(plain)
  @ValidateBy({
    name: 'heroCtaHref',
    validator: {
      validate: (value) => isInternalLink(value),
      defaultMessage: () =>
        'Lien interne invalide : une adresse du site qui commence par « / » (aucun lien externe).',
    },
  })
  heroCtaHref?: string | null;

  @IsOptional()
  @Transform(plain)
  @ValidateBy({
    name: 'socialFacebook',
    validator: {
      validate: (value) => isSocialUrl('facebook', value),
      defaultMessage: () =>
        'Adresse Facebook invalide : https:// et le site du réseau uniquement.',
    },
  })
  socialFacebook?: string | null;

  @IsOptional()
  @Transform(plain)
  @ValidateBy({
    name: 'socialInstagram',
    validator: {
      validate: (value) => isSocialUrl('instagram', value),
      defaultMessage: () =>
        'Adresse Instagram invalide : https:// et le site du réseau uniquement.',
    },
  })
  socialInstagram?: string | null;

  @IsOptional()
  @Transform(plain)
  @ValidateBy({
    name: 'socialTiktok',
    validator: {
      validate: (value) => isSocialUrl('tiktok', value),
      defaultMessage: () =>
        'Adresse Tiktok invalide : https:// et le site du réseau uniquement.',
    },
  })
  socialTiktok?: string | null;

  /** Nom du gouvernorat → montant. Seuls les 24 gouvernorats sont acceptés. */
  @IsOptional()
  @IsObject({ message: 'Frais par gouvernorat invalides.' })
  @ValidateBy({
    name: 'feePerGovernorate',
    validator: {
      validate: (value) =>
        !!value &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        Object.entries(value).every(
          ([name, fee]) => GOVERNORATES.includes(name) && isFee(fee),
        ),
      defaultMessage: () =>
        'Un gouvernorat inconnu ou un montant invalide (ex. « 7,000 »).',
    },
  })
  feePerGovernorate?: Record<string, string> | null;

  @IsBoolean({ message: 'Choix invalide.' })
  emailOrderReceived: boolean;

  @IsBoolean({ message: 'Choix invalide.' })
  emailOrderShipped: boolean;

  @IsBoolean({ message: 'Choix invalide.' })
  emailOrderCancelled: boolean;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    const text = plain({ value });
    return typeof text === 'string' ? text.toLowerCase() : text;
  })
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  @MaxLength(254)
  adminAlertEmail?: string | null;

  @IsISO8601(
    {},
    { message: 'Rechargez la page : date de modification manquante.' },
  )
  updatedAt: string;
}
