// Les données du menu : techniques, familles (avec leurs sous-familles) et
// marques, tirées du catalogue mis en cache comme le reste.
import { connection } from 'next/server';
import { getBrands, getCategories } from './api';
import type { BrandsData, CategoriesData } from './api/types';

type Urls = Record<string, string> | null;

export interface MenuData {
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
): MenuData {
  return {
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
    const [categories, brands] = await Promise.all([
      getCategories(),
      getBrands(),
    ]);
    return toMenu(categories, brands);
  } catch {
    return null;
  }
}
