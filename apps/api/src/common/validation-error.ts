import { BadRequestException } from '@nestjs/common';
import type { ValidationError } from 'class-validator';

/** Un message par champ, pour l'afficher sous le champ concerné. */
export function validationError(errors: ValidationError[]) {
  return new BadRequestException({
    message: 'Données invalides.',
    errors: Object.fromEntries(
      errors.map((error) => [
        error.property,
        Object.values(error.constraints ?? {})[0] ?? 'Valeur invalide.',
      ]),
    ),
  });
}
