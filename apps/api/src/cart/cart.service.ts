import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { ImagesService } from '../media/images.service.js';
import { publicImage, publicStatus } from '../public-catalog/card.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CartLineDto } from './cart.dto.js';

const variantWithProduct = {
  id: true,
  sku: true,
  label: true,
  price: true,
  compareAtPrice: true,
  stock: true,
  lowStockThreshold: true,
  availability: true,
  isActive: true,
  product: {
    select: {
      slug: true,
      name: true,
      status: true,
      brand: { select: { name: true, isActive: true } },
      images: {
        orderBy: [{ position: 'asc' as const }, { createdAt: 'asc' as const }],
        take: 1,
        select: { storageKey: true, alt: true, width: true, height: true },
      },
    },
  },
} satisfies Prisma.ProductVariantSelect;
type VariantRow = Prisma.ProductVariantGetPayload<{
  select: typeof variantWithProduct;
}>;

// Même forme que CartLine côté boutique (src/components/commande/types.ts) :
// un article qu'on ne peut plus vendre reste affiché, en rupture (maxQuantity
// à 0), plutôt que de disparaître sans explication.
export interface PricedCartLine {
  id: string;
  productHref: string;
  name: string;
  brand: string | null;
  variantLabel: string;
  sku: string;
  image: ReturnType<typeof publicImage>;
  unitPrice: string;
  compareAtPrice: string | null;
  quantity: number;
  maxQuantity: number;
  stockStatus: ReturnType<typeof publicStatus>;
}

export interface PricedCartTotals {
  subtotal: string;
  deliveryFee: null;
  total: string;
}

export interface PricedCart {
  items: PricedCartLine[];
  totals: PricedCartTotals;
  // Identifiants reçus mais introuvables (produit supprimé) : rien à
  // afficher pour eux, la boutique les retire silencieusement de ce qu'elle
  // a mémorisé.
  unknownIds: string[];
  // true si une quantité a été réduite ou un article mis en rupture : la
  // boutique doit en informer la personne.
  changed: boolean;
}

const money = (value: Prisma.Decimal) => value.toFixed(3);

function line(
  images: ImagesService,
  variant: VariantRow,
  requested: number,
): PricedCartLine {
  const onSale = variant.product.status === 'ACTIVE' && variant.isActive;
  const maxQuantity = onSale && variant.price !== null ? variant.stock : 0;
  const quantity = Math.max(0, Math.min(requested, maxQuantity));
  const unitPrice = variant.price ?? new Prisma.Decimal(0);
  return {
    id: variant.id,
    productHref: `/produit/${variant.product.slug}`,
    name: variant.product.name,
    brand: variant.product.brand?.isActive ? variant.product.brand.name : null,
    variantLabel: variant.label,
    sku: variant.sku,
    image: publicImage(images, variant.product.images[0] ?? null),
    unitPrice: money(unitPrice),
    compareAtPrice: variant.compareAtPrice?.greaterThan(unitPrice)
      ? money(variant.compareAtPrice)
      : null,
    quantity,
    maxQuantity,
    stockStatus: maxQuantity > 0 ? publicStatus(variant) : 'OUT_OF_STOCK',
  };
}

@Injectable()
export class CartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesService,
  ) {}

  async price(items: CartLineDto[]): Promise<PricedCart> {
    // Une seule ligne par variante : la dernière quantité demandée gagne.
    const requested = new Map(items.map((item) => [item.variantId, item.quantity]));
    const variants = await this.prisma.productVariant.findMany({
      where: { id: { in: [...requested.keys()] } },
      select: variantWithProduct,
    });
    const found = new Map(variants.map((variant) => [variant.id, variant]));

    const results: PricedCartLine[] = [];
    const unknownIds: string[] = [];
    let changed = false;
    let subtotal = new Prisma.Decimal(0);
    for (const [variantId, quantity] of requested) {
      const variant = found.get(variantId);
      if (!variant) {
        unknownIds.push(variantId);
        changed = true;
        continue;
      }
      const result = line(this.images, variant, quantity);
      if (result.quantity !== quantity) changed = true;
      subtotal = subtotal.add(new Prisma.Decimal(result.unitPrice).mul(result.quantity));
      results.push(result);
    }
    const total = money(subtotal);
    return {
      items: results,
      totals: { subtotal: total, deliveryFee: null, total },
      unknownIds,
      changed,
    };
  }
}
