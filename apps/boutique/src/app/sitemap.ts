import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import { getSitemap } from '../lib/api';
import { absoluteUrl } from '../lib/site';

/** Les pages fixes de la boutique ouvertes aux moteurs. */
const STATIC_PATHS = [
  '/',
  '/produits',
  '/categories',
  '/promos',
  '/livraison-paiement',
  '/contact',
  '/a-propos',
  '/cgv',
  '/mentions-legales',
  '/confidentialite',
  '/cookies',
];

// Produits, catégories et marques viennent de l'API (actifs seulement), mise en
// cache comme le reste du catalogue.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const { products, categories, brands, universes } = await getSitemap();
  const entry = (path: string, updatedAt?: string) => ({
    url: absoluteUrl(path),
    ...(updatedAt ? { lastModified: new Date(updatedAt) } : {}),
  });
  return [
    ...STATIC_PATHS.map((path) => entry(path)),
    ...universes.map((item) => entry(`/univers/${item.slug}`, item.updatedAt)),
    ...categories.map((item) =>
      entry(`/categorie/${item.slug}`, item.updatedAt),
    ),
    ...brands.map((item) => entry(`/marque/${item.slug}`, item.updatedAt)),
    ...products.map((item) => entry(`/produit/${item.slug}`, item.updatedAt)),
  ];
}
