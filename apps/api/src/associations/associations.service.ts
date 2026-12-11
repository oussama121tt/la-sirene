// Recalcul de nuit de « Souvent achetés ensemble », par le worker : à partir
// des commandes LIVRÉES seulement, en entier (jamais incrémenté). Aucune donnée
// personnelle n'est lue : seulement le produit de chaque ligne.
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { cooccurrences } from './cooccurrence.js';

@Injectable()
export class AssociationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Renvoie le nombre de paires gardées. */
  async recompute(): Promise<number> {
    const [items, products] = await Promise.all([
      this.prisma.orderItem.findMany({
        where: { order: { status: 'DELIVERED' } },
        select: { orderId: true, productSlug: true },
      }),
      this.prisma.product.findMany({ select: { id: true, slug: true } }),
    ]);
    // Un produit supprimé depuis (slug inconnu) est ignoré.
    const idOf = new Map(products.map((p) => [p.slug, p.id]));
    const orders = new Map<string, string[]>();
    for (const { orderId, productSlug } of items) {
      const id = idOf.get(productSlug);
      if (!id) continue;
      orders.set(orderId, [...(orders.get(orderId) ?? []), id]);
    }
    const pairs = cooccurrences([...orders.values()]);
    await this.prisma.$transaction([
      this.prisma.productAssociation.deleteMany(),
      this.prisma.productAssociation.createMany({
        data: pairs.map((pair) => ({ ...pair, updatedAt: new Date() })),
      }),
    ]);
    return pairs.length;
  }
}
