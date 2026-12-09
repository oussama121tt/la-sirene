// Commande d'invité (sprint 4.3) : prix, stock et frais de livraison sont
// toujours relus et recalculés ici — jamais reçus du client. Le stock ne
// bouge qu'à travers StockService (porte unique, voir single-door.spec.ts).
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { CacheInvalidationService } from '../cache-invalidation/cache-invalidation.service.js';
import { priceItems } from '../cart/cart.service.js';
import { evaluateCoupon } from './coupon.js';
import { Prisma } from '../generated/prisma/client.js';
import type { CouponRow } from './coupon.js';
import { ImagesService } from '../media/images.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StockError, StockService } from '../stock/stock.service.js';
import { EmailService } from '../email/email.service.js';
import type { CreateOrderDto } from './orders.dto.js';

type Tx = Prisma.TransactionClient;

export interface OrderPlaced {
  orderNumber: string;
  total: string;
  status: 'PENDING';
}

const money = (value: Prisma.Decimal) => value.toFixed(3);
const orderNumber = (createdAt: Date, seq: number) =>
  `CMD-${createdAt.getUTCFullYear()}-${String(seq).padStart(4, '0')}`;

/** Gratuite au-dessus du seuil, sinon le tarif du gouvernorat ou, à défaut,
 *  le tarif par défaut (0 si aucun des deux n'est réglé). */
function deliveryFeeFor(
  settings: {
    defaultFee: Prisma.Decimal | null;
    freeAbove: Prisma.Decimal | null;
    feePerGovernorate: Prisma.JsonValue;
  } | null,
  governorate: string,
  subtotal: Prisma.Decimal,
): Prisma.Decimal {
  if (!settings) return new Prisma.Decimal(0);
  if (settings.freeAbove && subtotal.greaterThanOrEqualTo(settings.freeAbove)) {
    return new Prisma.Decimal(0);
  }
  const perGovernorate =
    settings.feePerGovernorate &&
    typeof settings.feePerGovernorate === 'object' &&
    !Array.isArray(settings.feePerGovernorate)
      ? (settings.feePerGovernorate as Record<string, string>)
      : {};
  const specific = perGovernorate[governorate];
  if (specific) {
    return new Prisma.Decimal(specific);
  }
  return settings.defaultFee ?? new Prisma.Decimal(0);
}

/** Incrémente l'usage sous garde : jamais au-delà de la limite, même en cas
 *  de deux commandes simultanées avec le même code. */
async function consumeCoupon(tx: Tx, coupon: CouponRow): Promise<boolean> {
  const updated = await tx.$queryRaw<{ usedCount: number }[]>`
    UPDATE "Coupon"
    SET "usedCount" = "usedCount" + 1
    WHERE id = ${coupon.id}
      AND ("usageLimit" IS NULL OR "usedCount" < "usageLimit")
    RETURNING "usedCount"`;
  return updated.length > 0;
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesService,
    private readonly email: EmailService,
    private readonly cache: CacheInvalidationService,
  ) {}

  async create(dto: CreateOrderDto): Promise<OrderPlaced> {
    let placed;
    try {
      placed = await this.place(dto);
    } catch (error) {
      // Deux envois simultanés avec la même clé : l'un des deux perd la
      // course sur l'index unique plutôt que sur la lecture préalable.
      const duplicate =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002';
      if (!duplicate) throw error;
      const existing = await this.prisma.order.findUniqueOrThrow({
        where: { clientRequestId: dto.clientRequestId },
        select: { seq: true, createdAt: true, total: true },
      });
      placed = existing;
    }

    const result: OrderPlaced = {
      orderNumber: orderNumber(placed.createdAt, placed.seq),
      total: money(placed.total),
      status: 'PENDING',
    };

    if (dto.email) {
      await this.notify(dto.email, result);
    }

    return result;
  }

  private async place(dto: CreateOrderDto) {
    const existing = await this.prisma.order.findUnique({
      where: { clientRequestId: dto.clientRequestId },
      select: { seq: true, createdAt: true, total: true },
    });
    if (existing) return existing;

    const order = await this.prisma.$transaction(async (tx) => {
      const priced = await priceItems(tx, this.images, dto.items);
      if (priced.unknownIds.length > 0 || priced.changed) {
        throw new ConflictException({
          code: 'PANIER_MODIFIE',
          message:
            'Votre panier a changé (stock ou prix) : vérifiez-le avant de valider.',
        });
      }
      const subtotal = new Prisma.Decimal(priced.totals.subtotal);

      let discount: Prisma.Decimal | null = null;
      let coupon: CouponRow | null = null;
      if (dto.couponCode) {
        const result = await evaluateCoupon(tx, dto.couponCode, subtotal);
        if (!result.ok) {
          throw new BadRequestException({
            code: 'CODE_PROMO_INVALIDE',
            message: result.message,
          });
        }
        discount = result.discount.toDecimalPlaces(3);
        coupon = result.coupon;
      }

      const settings = await tx.shopSettings.findUnique({
        where: { id: 'shop' },
        select: { defaultFee: true, freeAbove: true, feePerGovernorate: true },
      });
      const deliveryFee = deliveryFeeFor(
        settings,
        dto.delivery.governorate,
        subtotal,
      );
      const total = subtotal.sub(discount ?? 0).add(deliveryFee);

      // Toujours le même ordre (celui des lignes déjà triées par
      // priceItems) : jamais d'interblocage entre deux commandes qui
      // partagent une variante. On part des lignes PRICÉES, jamais des
      // lignes reçues du client, qui peuvent répéter un identifiant.
      const lines = [...priced.items].sort((a, b) => a.id.localeCompare(b.id));
      for (const line of lines) {
        try {
          await StockService.apply(
            tx,
            line.id,
            { delta: -line.quantity },
            { reason: 'SALE' },
          );
        } catch (error) {
          if (error instanceof StockError) {
            throw new ConflictException({
              code: 'PANIER_MODIFIE',
              message:
                'Le stock a changé pendant la validation : vérifiez votre panier.',
            });
          }
          throw error;
        }
      }

      if (coupon && !(await consumeCoupon(tx, coupon))) {
        throw new ConflictException({
          code: 'CODE_PROMO_INVALIDE',
          message: 'Ce code promo vient d’atteindre sa limite d’utilisation.',
        });
      }

      return tx.order.create({
        data: {
          clientRequestId: dto.clientRequestId,
          fullName: dto.delivery.fullName,
          phone: dto.delivery.phone,
          email: dto.email ?? null,
          governorate: dto.delivery.governorate,
          city: dto.delivery.city,
          address: dto.delivery.address,
          note: dto.delivery.note ?? null,
          subtotal,
          discountAmount: discount,
          couponId: coupon?.id ?? null,
          couponCode: coupon?.code ?? null,
          deliveryFee,
          total,
          items: {
            create: priced.items.map((line) => ({
              variantId: line.id,
              productSlug: line.productHref.replace('/produit/', ''),
              productName: line.name,
              brand: line.brand,
              variantLabel: line.variantLabel,
              sku: line.sku,
              unitPrice: new Prisma.Decimal(line.unitPrice),
              quantity: line.quantity,
            })),
          },
          events: { create: { status: 'PENDING' } },
        },
        select: { seq: true, createdAt: true, total: true },
      });
    });

    // Une vente a toujours fait bouger le stock : la liste publique (statut,
    // quantités) doit être relue par les prochaines requêtes.
    this.cache.invalidate();
    return order;
  }

  /** Jamais fatal pour la commande : elle existe déjà, l'e-mail n'est qu'un
   *  à-côté (et déjà limité en débit par EmailService). */
  private async notify(email: string, placed: OrderPlaced) {
    try {
      const settings = await this.prisma.shopSettings.findUnique({
        where: { id: 'shop' },
        select: { emailOrderReceived: true },
      });
      if (settings?.emailOrderReceived ?? true) {
        await this.email.send('commande-recue', email, {
          orderNumber: placed.orderNumber,
          total: placed.total,
        });
      }
    } catch (error) {
      this.logger.error(
        `E-mail de confirmation non envoyé pour ${placed.orderNumber}.`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
