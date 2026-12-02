import { BadRequestException } from '@nestjs/common';
import type { ValidationError } from 'class-validator';

function firstMessage(error: ValidationError): string {
  const own = Object.values(error.constraints ?? {})[0];
  if (own) {
    return own;
  }
  return error.children?.length
    ? firstMessage(error.children[0])
    : 'Valeur invalide.';
}

const NESTED = ['variants', 'defaultVariant', 'attributes'];

/** « variants.0.price » : le détail d'un objet ou d'une liste d'objets. */
function leaves(error: ValidationError, path: string): [string, string][] {
  if (error.children?.length) {
    return error.children.flatMap((child) =>
      leaves(child, `${path}.${child.property}`),
    );
  }
  return [[path, firstMessage(error)]];
}

/** Un message par champ, pour l'afficher sous le champ concerné. */
export function validationError(errors: ValidationError[]) {
  return new BadRequestException({
    message: 'Données invalides.',
    errors: Object.fromEntries(
      errors.flatMap((error): [string, string][] => [
        [error.property, firstMessage(error)],
        ...(NESTED.includes(error.property) && error.children?.length
          ? leaves(error, error.property)
          : []),
      ]),
    ),
  });
}
