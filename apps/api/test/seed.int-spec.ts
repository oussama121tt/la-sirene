import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { CATEGORY_NAMES, seed } from '../prisma/seed-data.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

describe('Seed (intégration)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await resetCatalog(prisma);
  });

  afterAll(async () => {
    await resetCatalog(prisma);
    await app.close();
  });

  const counts = async () => ({
    categories: await prisma.category.count(),
    brands: await prisma.brand.count(),
    products: await prisma.product.count(),
    links: await prisma.productCategory.count(),
    variants: await prisma.productVariant.count(),
    movements: await prisma.stockMovement.count(),
  });

  it('relancé deux fois, ne crée aucun doublon', async () => {
    await seed(prisma);
    const first = await counts();
    await seed(prisma);

    expect(await counts()).toEqual(first);
    expect(first).toEqual({
      categories: 20,
      brands: 2,
      products: 3,
      links: 6,
      variants: 5,
      movements: 4,
    });
  });

  it('respecte l’ordre demandé', async () => {
    for (const [type, names] of Object.entries(CATEGORY_NAMES)) {
      const rows = await prisma.category.findMany({
        where: { type: type as 'TECHNIQUE' | 'FAMILY' },
        orderBy: { position: 'asc' },
      });
      expect(rows.map((row) => row.name)).toEqual(names);
    }
  });

  it('rattache chaque produit à une technique et une famille', async () => {
    const products = await prisma.product.findMany({
      include: { categories: { include: { category: true } } },
    });
    for (const product of products) {
      expect(
        product.categories.map((link) => link.category.type).sort(),
      ).toEqual(['FAMILY', 'TECHNIQUE']);
    }
  });
});
