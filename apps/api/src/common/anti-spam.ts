// Anti-spam des formulaires publics, sans service tiers : un champ piège
// (invisible pour une personne), un délai minimum de remplissage et un filtre
// de liens. Les limites par IP et par adresse sont posées par chaque service.
import { BadRequestException } from '@nestjs/common';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Champs ajoutés à chaque formulaire public (envoyés par la boutique). */
export class HumanCheckDto {
  /** Champ piège : toujours vide dans un envoi légitime. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;

  /** Millisecondes écoulées entre l'affichage du formulaire et l'envoi. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(7 * 24 * 3_600_000)
  filledIn?: number;
}

/**
 * Délai minimum. `SPAM_MIN_FILL_MS` n'est lue QUE si NODE_ENV vaut « test »
 * (les parcours automatisés remplissent en quelques millisecondes) : en
 * production, la valeur du formulaire s'applique toujours.
 */
export function minFillMs(
  fallback: number,
  env: NodeJS.ProcessEnv = process.env,
): number {
  if (env.NODE_ENV !== 'test') return fallback;
  const value = Number(env.SPAM_MIN_FILL_MS);
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

/** Refuse un envoi de robot, sans dire laquelle des règles l'a arrêté. */
export function assertHuman(
  dto: HumanCheckDto,
  fallbackMinMs: number,
  message: string,
  env: NodeJS.ProcessEnv = process.env,
): void {
  if (dto.website) throw new BadRequestException(message);
  // Un champ absent compte pour 0 : un robot qui l'omet ne passe pas.
  if ((dto.filledIn ?? 0) < minFillMs(fallbackMinMs, env)) {
    throw new BadRequestException(message);
  }
}

const LINK =
  /(?:https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|info|biz|ru|cn|xyz|top|click|shop|site|online|link)\b|t\.me\/|bit\.ly)/i;

/** Un message ne contient pas de lien (les pourriels en sont pleins). */
export const hasLink = (text: string): boolean => LINK.test(text);

/**
 * Limite de requêtes d'un formulaire. `FORM_THROTTLE_LIMIT` n'est lue que si
 * NODE_ENV vaut « test » : la suite automatisée envoie plus de requêtes par
 * minute qu'un visiteur.
 */
export function formLimit(
  fallback: number,
  env: NodeJS.ProcessEnv = process.env,
): number {
  if (env.NODE_ENV !== 'test') return fallback;
  const value = Number(env.FORM_THROTTLE_LIMIT);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}
