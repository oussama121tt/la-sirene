import { Matches, ValidateIf } from 'class-validator';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DATE = 'doit être une date AAAA-MM-JJ.';
const given = (o: Record<string, unknown>, key: string) => o[key] !== undefined;

/** Jours inclus, à l'heure de Tunis (même bornes que PeriodSelector). */
export class StatsQueryDto {
  @Matches(DAY, { message: DATE })
  from!: string;

  @Matches(DAY, { message: DATE })
  to!: string;

  @ValidateIf(given)
  @Matches(DAY, { message: DATE })
  previousFrom?: string;

  @ValidateIf(given)
  @Matches(DAY, { message: DATE })
  previousTo?: string;
}
