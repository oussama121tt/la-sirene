// Familles, caractéristiques, marques et techniques, lues en quelques
// requêtes pour l'export, le modèle et l'import.
import type { Definition } from '../attributes/attribute-types.js';
import { toDefinition } from '../attributes/definitions.js';
import type { Category, Prisma } from '../generated/prisma/client.js';

export interface CatalogContext {
  categories: Map<string, Category>;
  families: Category[];
  /** Définitions applicables à une famille ou sous-famille. */
  definitionsFor: (categoryId: string) => Definition[];
  /** Colonnes d'une feuille : la famille et toutes ses sous-familles. */
  columnsFor: (rootId: string) => Definition[];
  /** « Parent › Enfant » pour un enfant. */
  path: (categoryId: string) => string;
  rootOf: (categoryId: string) => Category;
  childrenOf: (rootId: string) => Category[];
  techniques: Category[];
  brands: { id: string; name: string }[];
}

export async function loadCatalog(
  tx: Prisma.TransactionClient,
): Promise<CatalogContext> {
  const [categories, attributes, brands] = [
    await tx.category.findMany({
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
    }),
    await tx.attributeDefinition.findMany({
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    }),
    await tx.brand.findMany({
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true },
    }),
  ];
  const byId = new Map(categories.map((entry) => [entry.id, entry]));
  const own = (id: string) =>
    attributes.filter((entry) => entry.categoryId === id).map(toDefinition);
  const childrenOf = (rootId: string) =>
    categories.filter((entry) => entry.parentId === rootId);
  const rootOf = (id: string) => {
    const category = byId.get(id)!;
    return category.parentId ? byId.get(category.parentId)! : category;
  };

  return {
    categories: byId,
    families: categories.filter(
      (entry) => entry.type === 'FAMILY' && !entry.parentId,
    ),
    definitionsFor: (id) => {
      const parent = byId.get(id)?.parentId;
      return [...(parent ? own(parent) : []), ...own(id)];
    },
    columnsFor: (rootId) => {
      const all = [
        ...own(rootId),
        ...childrenOf(rootId).flatMap((child) => own(child.id)),
      ];
      // Une même clé dans deux sous-familles sœurs : une seule colonne par
      // libellé.
      return [...new Map(all.map((entry) => [entry.label, entry])).values()];
    },
    path: (id) => {
      const category = byId.get(id)!;
      return category.parentId
        ? `${byId.get(category.parentId)!.name} › ${category.name}`
        : category.name;
    },
    rootOf,
    childrenOf,
    techniques: categories.filter((entry) => entry.type === 'TECHNIQUE'),
    brands,
  };
}
