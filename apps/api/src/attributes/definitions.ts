// Lecture des définitions de caractéristiques.
import type {
  AttributeDefinition,
  Prisma,
} from '../generated/prisma/client.js';
import type { AttributeOption, Definition } from './attribute-types.js';

export function optionsOf(row: { options: Prisma.JsonValue }) {
  return (row.options ?? []) as unknown as AttributeOption[];
}

export function toDefinition(row: AttributeDefinition): Definition {
  return {
    key: row.key,
    label: row.label,
    type: row.type,
    level: row.level,
    unit: row.unit,
    required: row.required,
    min: row.min === null ? null : row.min.toNumber(),
    max: row.max === null ? null : row.max.toNumber(),
    decimals: row.decimals,
    options: optionsOf(row),
  };
}

/**
 * Caractéristiques d'un produit : celles de sa famille et du parent de
 * celle-ci, héritées d'abord. Une clé est unique dans une famille.
 */
export async function familyDefinitions(
  tx: Prisma.TransactionClient,
  familyId: string,
): Promise<Definition[]> {
  const family = await tx.category.findUnique({
    where: { id: familyId },
    select: { id: true, parentId: true },
  });
  if (!family) {
    return [];
  }
  const ids = family.parentId ? [family.parentId, family.id] : [family.id];
  const rows = await tx.attributeDefinition.findMany({
    where: { categoryId: { in: ids } },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
  });
  return ids.flatMap((id) =>
    rows.filter((row) => row.categoryId === id).map(toDefinition),
  );
}
