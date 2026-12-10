import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { ImagesService } from '../media/images.service.js';
import { publicImage, publicStatus } from '../public-catalog/card.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { evaluateCoupon } from '../orders/coupon.js';
import { deliveryFeeFor } from '../orders/delivery-fee.js';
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
/** Un client Prisma normal, ou la transaction en cours (OrdersService). */
export type Queryable = Pick<
  PrismaService,
  'productVariant' | 'coupon' | 'shopSettings'
>;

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
  discount?: string | null;
  couponCode?: string | null;
  // null si le gouvernorat n'a pas encore été indiqué (page panier, avant
  // la livraison) : seule la page de livraison connaît le vrai montant.
  deliveryFee: string | null;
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
  // Message à afficher si le code promo donné n'a pas pu être appliqué.
  couponError?: string | null;
}

export const money = (value: Prisma.Decimal) => value.toFixed(3);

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

/**
 * Le calcul partagé par le panier (hors transaction) et la commande (dans sa
 * transaction, sur des lignes verrouillées) : même règles, un seul endroit.
 */
export async function priceItems(
  client: Queryable,
  images: ImagesService,
  items: CartLineDto[],
  couponCode?: string,
  governorate?: string,
): Promise<PricedCart> {
  // Une seule ligne par variante : la dernière quantité demandée gagne.
  const requested = new Map(items.map((item) => [item.variantId, item.quantity]));
  const variants = await client.productVariant.findMany({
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
    const result = line(images, variant, quantity);
    if (result.quantity !== quantity) changed = true;
    subtotal = subtotal.add(new Prisma.Decimal(result.unitPrice).mul(result.quantity));
    results.push(result);
  }
  let discount: Prisma.Decimal | null = null;
  let couponError: string | null = null;
  let appliedCode: string | null = null;
  if (couponCode) {
    const result = await evaluateCoupon(client, couponCode, subtotal);
    if (result.ok) {
      discount = result.discount;
      appliedCode = result.coupon.code;
    } else {
      couponError = result.message;
    }
  }
  const afterDiscount = discount ? subtotal.sub(discount) : subtotal;
  let deliveryFee: Prisma.Decimal | null = null;
  if (governorate) {
    const settings = await client.shopSettings.findUnique({
      where: { id: 'shop' },
      select: { defaultFee: true, freeAbove: true, feePerGovernorate: true },
    });
    deliveryFee = deliveryFeeFor(settings, governorate, afterDiscount);
  }
  const total = money(deliveryFee ? afterDiscount.add(deliveryFee) : afterDiscount);
  return {
    items: results,
    totals: {
      subtotal: money(subtotal),
      discount: discount ? money(discount) : null,
      couponCode: appliedCode,
      deliveryFee: deliveryFee ? money(deliveryFee) : null,
      total,
    },
    unknownIds,
    changed,
    couponError,
  };
}

@Injectable()
export class CartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesService,
  ) {}

  price(
    items: CartLineDto[],
    couponCode?: string,
    governorate?: string,
  ): Promise<PricedCart> {
    return priceItems(this.prisma, this.images, items, couponCode, governorate);
  }
}
