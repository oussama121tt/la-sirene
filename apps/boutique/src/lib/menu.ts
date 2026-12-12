// Les données du menu : techniques, familles (avec leurs sous-familles) et
// marques, tirées du catalogue mis en cache comme le reste.
import { connection } from 'next/server';
import { getBrands, getCategories, getUniverses } from './api';
import type { BrandsData, CategoriesData, UniverseData } from './api/types';

type Urls = Record<string, string> | null;

export interface MenuUniverse {
  name: string;
  slug: string;
  families: {
    name: string;
    slug: string;
    children: { name: string; slug: string }[];
  }[];
  /** Seulement pour Pêche. */
  techniques: { name: string; slug: string; image: Urls }[];
}

export interface MenuData {
  /** Les univers, dans l'ordre choisi par l'administrateur. */
  universes: MenuUniverse[];
  techniques: { name: string; slug: string; image: Urls }[];
  families: {
    name: string;
    slug: string;
    children: { name: string; slug: string }[];
  }[];
  brands: { name: string; slug: string }[];
}

/** Réduit les réponses de l'API à ce que le menu affiche. */
export function toMenu(
  categories: CategoriesData,
  brands: BrandsData,
  universes: UniverseData[] = [],
): MenuData {
  const byslug = new Map(categories.map((entry) => [entry.slug, entry]));
  return {
    universes: universes.map((universe) => ({
      name: universe.name,
      slug: universe.slug,
      families: universe.families.map(({ name, slug }) => ({
        name,
        slug,
        children: (byslug.get(slug)?.children ?? []).map((child) => ({
          name: child.name,
          slug: child.slug,
        })),
      })),
      techniques: universe.techniques.map(({ name, slug, image }) => ({
        name,
        slug,
        image,
      })),
    })),
    techniques: categories
      .filter((entry) => entry.type === 'TECHNIQUE')
      .map(({ name, slug, imageUrl }) => ({ name, slug, image: imageUrl })),
    families: categories
      .filter((entry) => entry.type === 'FAMILY')
      .map(({ name, slug, children }) => ({
        name,
        slug,
        children: children.map((child) => ({
          name: child.name,
          slug: child.slug,
        })),
      })),
    brands: brands.map(({ name, slug }) => ({ name, slug })),
  };
}

/**
 * Appelé par la structure commune : les pages se rendent à chaque demande (le
 * menu dépend du catalogue, absent à la compilation), mais les appels à l'API
 * restent mis en cache. Une panne du catalogue ne casse pas le reste du site :
 * le menu n'a alors que ses liens fixes.
 */
export async function getMenu(): Promise<MenuData | null> {
  await connection();
  try {
    const [categories, brands, universes] = await Promise.all([
      getCategories(),
      getBrands(),
      // Sans univers (panne), le menu garde techniques et familles à plat.
      getUniverses().catch(() => []),
    ]);
    return toMenu(categories, brands, universes);
  } catch {
    return null;
  }
}
