// Ce que la recherche demandée couvre : la catégorie et les caractéristiques
// filtrables qui s'y appliquent. Une même clé peut avoir des types différents
// d'une famille à l'autre (« taille » : nombre pour une turlutte, texte pour
// un hameçon) : elle se lit toujours dans la catégorie demandée.
import { NotFoundException } from '@nestjs/common';
import { optionsOf } from '../attributes/definitions.js';
import type {
  AttributeType,
  CategoryType,
} from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';

export interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  type: CategoryType;
  parentId: string | null;
}

export interface FilterableAttribute {
  key: string;
  label: string;
  unit: string | null;
  decimals: number;
  types: Set<AttributeType>;
  /** Choix des listes (libellés). */
  options: Set<string>;
}

export interface Scope {
  /** Catégories actives. */
  categories: CategoryNode[];
  selected: CategoryNode | null;
  /** Par clé, dans l'ordre d'affichage. */
  attributes: Map<string, FilterableAttribute>;
}

export async function loadScope(
  prisma: PrismaService,
  categorySlug: string | undefined,
  /** Sous-familles choisies : elles précisent les caractéristiques proposées. */
  subfamilySlugs: string[] = [],
): Promise<Scope> {
  const categories: CategoryNode[] = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: [{ position: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      name: true,
      slug: true,
      type: true,
      parentId: true,
    },
  });
  let selected: CategoryNode | null = null;
  if (categorySlug !== undefined) {
    // Même réponse que /api/products pour une catégorie inconnue ou inactive.
    selected = categories.find((entry) => entry.slug === categorySlug) ?? null;
    if (!selected) {
      throw new NotFoundException('Catégorie introuvable.');
    }
  }

  const rows = await prisma.attributeDefinition.findMany({
    where: { filterable: true },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
  });
  // Les familles qui décident des caractéristiques : la famille demandée, ou, à
  // défaut (technique, marque, promos), les sous-familles choisies.
  const families =
    selected?.type === 'FAMILY'
      ? [selected]
      : categories.filter(
          (entry) =>
            entry.type === 'FAMILY' && subfamilySlugs.includes(entry.slug),
        );
  const tree = families.length
    ? new Set(
        families.flatMap((family) => [
          family.id,
          ...(family.parentId ? [family.parentId] : []),
          ...categories
            .filter((entry) => entry.parentId === family.id)
            .map((entry) => entry.id),
        ]),
      )
    : null;

  const attributes = new Map<string, FilterableAttribute>();
  for (const row of rows) {
    if (tree && !tree.has(row.categoryId)) {
      continue;
    }
    const entry = attributes.get(row.key) ?? {
      key: row.key,
      label: row.label,
      unit: row.unit,
      decimals: row.decimals,
      types: new Set<AttributeType>(),
      options: new Set<string>(),
    };
    entry.types.add(row.type);
    if (row.type === 'SELECT' || row.type === 'MULTISELECT') {
      for (const option of optionsOf(row)) {
        entry.options.add(option.label);
      }
    }
    attributes.set(row.key, entry);
  }
  return { categories, selected, attributes };
}

/** Les slugs d'une catégorie et de ses sous-catégories. */
export function slugsUnder(scope: Scope, category: CategoryNode): string[] {
  return [
    category.slug,
    ...scope.categories
      .filter((entry) => entry.parentId === category.id)
      .map((entry) => entry.slug),
  ];
}
