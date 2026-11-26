import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './create-test-app.js';

describe('Stock (intégration)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  const id = `test-${randomUUID()}`;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await prisma.product.create({
      data: {
        slug: id,
        name: id,
        brand: { create: { name: id, slug: id } },
        variants: {
          create: { sku: id, label: 'test', price: '1.000', stock: 1 },
        },
      },
    });
  });

  afterAll(async () => {
    await prisma.product.deleteMany({ where: { slug: id } });
    await prisma.brand.deleteMany({ where: { slug: id } });
    await app.close();
  });

  it('refuse un stock négatif (contrainte CHECK)', async () => {
    await expect(
      prisma.productVariant.update({
        where: { sku: id },
        data: { stock: -1 },
      }),
    ).rejects.toThrow(/ProductVariant_stock_check/);

    const variant = await prisma.productVariant.findUniqueOrThrow({
      where: { sku: id },
    });
    expect(variant.stock).toBe(1);
  });
});
