// Données de démonstration : photos de catégories et produits. Jamais lancé
// par db:seed (qui prépare aussi la vraie boutique) : seulement par
// db:demo-reset et les tests.
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { ImagesService } from '../src/media/images.service.js';
import type { StorageService } from '../src/media/storage.service.js';
import { StockService } from '../src/stock/stock.service.js';
import { demoPhoto } from './demo-images.js';
import { seedDemoProducts } from './demo-products.js';

/** Dégradés des photos de catégories de démonstration. */
const DEMO_COLORS: [string, string][] = [
  ['#144e76', '#0d7b95'],
  ['#0d7b95', '#01d0ce'],
  ['#4b5563', '#0d7b95'],
  ['#f59e0b', '#144e76'],
];

/**
 * Donne une photo aux catégories qui n'en ont pas, puis crée les produits
 * absents. Ne modifie jamais une photo existante.
 */
export async function seedDemo(prisma: PrismaClient, storage: StorageService) {
  const images = new ImagesService(storage);
  const categories = await prisma.category.findMany({
    where: { imageKey: null },
    orderBy: [{ type: 'asc' }, { position: 'asc' }, { name: 'asc' }],
    select: { id: true },
  });
  for (const [index, { id }] of categories.entries()) {
    const [from, to] = DEMO_COLORS[index % DEMO_COLORS.length];
    const imageKey = await images.store(
      'categories',
      await demoPhoto(from, to),
    );
    await prisma.category.update({ where: { id }, data: { imageKey } });
  }
  // Les univers aussi (grandes cartes de l'accueil).
  const universes = await prisma.universe.findMany({
    where: { imageKey: null },
    orderBy: [{ position: 'asc' }, { name: 'asc' }],
    select: { id: true },
  });
  for (const [index, { id }] of universes.entries()) {
    const [from, to] = DEMO_COLORS[index % DEMO_COLORS.length];
    const imageKey = await images.store(
      'categories',
      await demoPhoto(from, to),
    );
    await prisma.universe.update({ where: { id }, data: { imageKey } });
  }
  await seedDemoProducts(prisma, images);
  // Les variantes créées sous leur seuil reçoivent leur alerte.
  await StockService.reconcileAlerts(prisma);
}
