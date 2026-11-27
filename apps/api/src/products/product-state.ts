// État d'un produit pendant une écriture, et contrôle de publication.
import { UnprocessableEntityException } from '@nestjs/common';
import { familyDefinitions } from '../attributes/definitions.js';
import type { Prisma } from '../generated/prisma/client.js';
import { Missing, missingForActive } from './rules.js';

type Tx = Prisma.TransactionClient;
type Values = Record<string, unknown>;

/** Même nom que le verrou des écritures de photos. */
export const imagesLockName = (productId: string) =>
  `product-images:${productId}`;

/** Les photos ne bougent plus jusqu'à la fin de la transaction. */
export function lockImages(tx: Tx, productId: string) {
  const name = imagesLockName(productId);
  return tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${name}))`;
}

export async function missingOf(tx: Tx, productId: string): Promise<Missing[]> {
  const product = await tx.product.findUniqueOrThrow({
    where: { id: productId },
    include: {
      categories: {
        where: { category: { type: 'FAMILY' } },
        select: { categoryId: true },
      },
      variants: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
      _count: { select: { images: true } },
    },
  });
  const familyId = product.categories[0]?.categoryId;
  const missing = missingForActive(
    familyId ? await familyDefinitions(tx, familyId) : [],
    {
      photoCount: product._count.images,
      attributes: product.attributes as Values,
      variants: product.variants.map((variant) => ({
        id: variant.id,
        sku: variant.sku,
        hasPrice: variant.price !== null,
        isActive: variant.isActive,
        attributes: variant.attributes as Values,
      })),
    },
  );
  if (!familyId) {
    missing.push({ code: 'family', message: 'Choisissez une famille.' });
  }
  return missing;
}

export function refusePublication(missing: Missing[], message: string): never {
  throw new UnprocessableEntityException({
    statusCode: 422,
    message,
    missing: missing.map((entry) => entry.message),
    // « code » permet à l'écran d'ouvrir la section concernée.
    details: missing,
  });
}
