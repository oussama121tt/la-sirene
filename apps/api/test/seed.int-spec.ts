import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { CATEGORY_NAMES, seed } from '../prisma/seed-data.js';
import { AttributesService } from '../src/attributes/attributes.service.js';
import { StorageService } from '../src/media/storage.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';

describe('Seed (intégration)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let storage: StorageService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    storage = app.get(StorageService);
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
    images: await prisma.productImage.count(),
    attributes: await prisma.attributeDefinition.count(),
  });

  it('relancé deux fois, ne crée aucun doublon', async () => {
    await seed(prisma, storage);
    const first = await counts();
    await seed(prisma, storage);

    expect(await counts()).toEqual(first);
    expect(first).toEqual({
      categories: 20,
      brands: 14,
      products: 3,
      links: 6,
      variants: 5,
      movements: 4,
      images: 4,
      attributes: 34,
    });
  });

  it('ne modifie jamais une catégorie existante', async () => {
    const renamed = await prisma.category.update({
      where: { slug: 'cannes' },
      data: {
        name: 'Cannes à pêche',
        position: 99,
        isActive: false,
        intro: 'Texte saisi',
      },
    });
    // Slug changé aussi : reconnue par son nom, pas recréée.
    await prisma.category.update({
      where: { slug: 'moulinets' },
      data: { slug: 'moulinets-de-peche' },
    });

    await seed(prisma, storage);

    expect(
      await prisma.category.findUniqueOrThrow({ where: { id: renamed.id } }),
    ).toMatchObject({
      name: 'Cannes à pêche',
      position: 99,
      isActive: false,
      intro: 'Texte saisi',
    });
    expect(await prisma.category.count()).toBe(20);
    await resetCatalog(prisma);
    await seed(prisma, storage);
  });

  it('conserve une marque renommée et une caractéristique modifiée', async () => {
    const brand = await prisma.brand.update({
      where: { slug: 'shimano' },
      data: { name: 'Shimano Tunisie', isActive: false },
    });
    // Slug changé : reconnue par son nom.
    await prisma.brand.update({
      where: { slug: 'daiwa' },
      data: { slug: 'daiwa-japon' },
    });
    const attribute = await prisma.attributeDefinition.findFirstOrThrow({
      where: { key: 'materiau' },
    });
    await prisma.attributeDefinition.update({
      where: { id: attribute.id },
      data: { label: 'Matière' },
    });

    await seed(prisma, storage);

    expect(
      await prisma.brand.findUniqueOrThrow({ where: { id: brand.id } }),
    ).toMatchObject({ name: 'Shimano Tunisie', isActive: false });
    expect(await prisma.brand.count()).toBe(14);
    expect(await prisma.attributeDefinition.count()).toBe(34);
    expect(
      (
        await prisma.attributeDefinition.findUniqueOrThrow({
          where: { id: attribute.id },
        })
      ).label,
    ).toBe('Matière');
    await resetCatalog(prisma);
    await seed(prisma, storage);
  });

  it('crée des valeurs de démonstration valides', async () => {
    const products = await prisma.product.findMany({
      include: { categories: true, variants: true },
    });
    const attributes = app.get(AttributesService);
    for (const product of products) {
      const ids = product.categories.map((link) => link.categoryId);
      const check = async (level: 'PRODUCT' | 'VARIANT', values: unknown) =>
        (await attributes.validate(ids, level, values as object as never))
          .errors;
      expect(await check('PRODUCT', product.attributes)).toEqual({});
      for (const variant of product.variants) {
        expect(await check('VARIANT', variant.attributes)).toEqual({});
      }
    }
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
