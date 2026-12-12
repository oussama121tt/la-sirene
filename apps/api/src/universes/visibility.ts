// Ce que le public a le droit de voir : une famille n'est visible que si elle
// est active, que son parent l'est et que son univers l'est (« pas d'univers »
// reste visible : données antérieures aux univers).
import type { Prisma } from '../generated/prisma/client.js';

export const PECHE_ID = 'universe-peche';

export const universeOk = {
  OR: [{ universeId: null }, { universe: { isActive: true } }],
} satisfies Prisma.CategoryWhereInput;

/** Une famille (de premier niveau ou sous-famille) visible du public. */
export const publicFamily = {
  type: 'FAMILY',
  isActive: true,
  OR: [
    { parentId: null, ...universeOk },
    { parent: { isActive: true, ...universeOk } },
  ],
} satisfies Prisma.CategoryWhereInput;

/** Une catégorie (famille ou technique) visible du public. */
export const publicCategory = {
  isActive: true,
  OR: [
    { parentId: null, ...universeOk },
    { parent: { isActive: true, ...universeOk } },
  ],
} satisfies Prisma.CategoryWhereInput;

/** Même règle pour le SQL brut ; `f` est l'alias de la famille. */
export const PUBLIC_FAMILY_SQL = (
  f = 'f',
) => `(${f}.type = 'FAMILY' AND ${f}."isActive" AND (
  (${f}."parentId" IS NULL AND (${f}."universeId" IS NULL OR EXISTS (SELECT 1 FROM "Universe" u WHERE u.id = ${f}."universeId" AND u."isActive")))
  OR EXISTS (SELECT 1 FROM "Category" parent WHERE parent.id = ${f}."parentId" AND parent."isActive"
    AND (parent."universeId" IS NULL OR EXISTS (SELECT 1 FROM "Universe" u WHERE u.id = parent."universeId" AND u."isActive")))
))`;
