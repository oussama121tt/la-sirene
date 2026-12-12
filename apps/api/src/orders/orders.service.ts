// Commande d'invité (sprint 4.3) : prix, stock et frais de livraison sont
// toujours relus et recalculés ici — jamais reçus du client. Le stock ne
// bouge qu'à travers StockService (porte unique, voir single-door.spec.ts).
import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { assertHuman } from '../common/anti-spam.js';
import { CacheInvalidationService } from '../cache-invalidation/cache-invalidation.service.js';
import { priceItems } from '../cart/cart.service.js';
import { fingerprint } from '../common/idempotency.js';
import { orderNumber } from '../common/order-number.js';
import { COUPON_EXHAUSTED, evaluateCoupon } from './coupon.js';
import { deliveryFeeFor } from './delivery-fee.js';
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

// Anti-abus (4.3) : au-delà, on suspecte un envoi automatisé plutôt qu'une
// personne qui commande plusieurs fois par erreur.
const MAX_PENDING_PER_PHONE = 3;
const PHONE_WINDOW_MS = 10 * 60 * 1000;
const MAX_ORDERS_PER_PHONE_IN_WINDOW = 5;

function tooManyRequests(message: string): never {
  throw new HttpException({ message }, HttpStatus.TOO_MANY_REQUESTS);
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

  async create(
    dto: CreateOrderDto,
    idempotencyKey: string,
    customerId?: string,
  ): Promise<OrderPlaced> {
    // Même contenu, même clé : une clé réutilisée pour une commande
    // différente est un signe d'erreur (ou d'abus), jamais rejouée.
    const payloadHash = fingerprint('ORDER', {
      items: dto.items,
      delivery: dto.delivery,
      email: dto.email ?? null,
      couponCode: dto.couponCode ?? null,
    });
    let placed;
    try {
      placed = await this.place(dto, idempotencyKey, payloadHash, customerId);
    } catch (error) {
      // Deux envois simultanés avec la même clé : l'un des deux perd la
      // course sur l'index unique plutôt que sur la lecture préalable.
      const duplicate =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002';
      if (!duplicate) throw error;
      const existing = await this.prisma.order.findUniqueOrThrow({
        where: { clientRequestId: idempotencyKey },
        select: { seq: true, createdAt: true, total: true, payloadHash: true },
      });
      if (existing.payloadHash !== payloadHash) {
        throw new ConflictException({
          code: 'CLE_DEJA_UTILISEE',
          message: 'Cette clé d’envoi a déjà servi à une autre commande.',
        });
      }
      placed = { ...existing, created: false };
    }

    const result: OrderPlaced = {
      orderNumber: orderNumber(placed.createdAt, placed.seq),
      total: money(placed.total),
      status: 'PENDING',
    };

    // Un renvoi (même clientRequestId) a déjà reçu son e-mail la première
    // fois : ne jamais le renvoyer, pour ne pas doubler la confirmation.
    // L'alerte à l'équipe part de la notification créée dans la transaction
    // (voir place()), relayée par NotificationEmailsService comme les
    // alertes de stock : pas d'envoi direct ici.
    if (placed.created && dto.email) {
      await this.notify(dto.email, result);
    }

    return result;
  }

  private async place(
    dto: CreateOrderDto,
    idempotencyKey: string,
    payloadHash: string,
    customerId?: string,
  ): Promise<{
    seq: number;
    createdAt: Date;
    total: Prisma.Decimal;
    created: boolean;
  }> {
    // Un robot remplit ce champ, invisible pour une personne : rejeté sans
    // détail (même message qu'une autre erreur de saisie).
    // 0,8 s : une personne qui confirme vite ne doit pas être refusée.
    assertHuman(dto, 800, 'Commande invalide.');

    const existing = await this.prisma.order.findUnique({
      where: { clientRequestId: idempotencyKey },
      select: { seq: true, createdAt: true, total: true, payloadHash: true },
    });
    if (existing) {
      if (existing.payloadHash !== payloadHash) {
        throw new ConflictException({
          code: 'CLE_DEJA_UTILISEE',
          message: 'Cette clé d’envoi a déjà servi à une autre commande.',
        });
      }
      return { ...existing, created: false };
    }

    // Anti-abus par téléphone : rien de tout ça pour un simple rejeu d'une
    // commande déjà créée (ci-dessus), seulement pour une commande neuve.
    const [pending, recent] = await Promise.all([
      this.prisma.order.count({
        where: { phone: dto.delivery.phone, status: 'PENDING' },
      }),
      this.prisma.order.count({
        where: {
          phone: dto.delivery.phone,
          createdAt: { gte: new Date(Date.now() - PHONE_WINDOW_MS) },
        },
      }),
    ]);
    if (pending >= MAX_PENDING_PER_PHONE) {
      tooManyRequests(
        'Trop de commandes en attente pour ce numéro. Contactez-nous pour les faire avancer.',
      );
    }
    if (recent >= MAX_ORDERS_PER_PHONE_IN_WINDOW) {
      tooManyRequests(
        'Trop de commandes pour ce numéro : réessayez plus tard.',
      );
    }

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
          const body = { code: 'CODE_PROMO_INVALIDE', message: result.message };
          // Épuisé : 409, comme à l'incrément atomique plus bas.
          throw result.exhausted
            ? new ConflictException(body)
            : new BadRequestException(body);
        }
        discount = result.discount.toDecimalPlaces(3);
        coupon = result.coupon;
      }

      const afterDiscount = subtotal.sub(discount ?? 0);
      const settings = await tx.shopSettings.findUnique({
        where: { id: 'shop' },
        select: {
          defaultFee: true,
          freeAbove: true,
          feePerGovernorate: true,
          maxOrderAmount: true,
        },
      });
      // Même base que /api/cart/price (après remise) : sinon, un code promo
      // qui fait franchir le seuil de gratuité donnerait un total différent
      // de celui montré au récapitulatif.
      const deliveryFee = deliveryFeeFor(
        settings,
        dto.delivery.governorate,
        afterDiscount,
      );
      const total = afterDiscount.add(deliveryFee);

      // Anti-abus : montant maximum configurable (Réglages), vérifié sur le
      // total final (après remise et livraison).
      if (
        settings?.maxOrderAmount &&
        total.greaterThan(settings.maxOrderAmount)
      ) {
        throw new BadRequestException({
          code: 'MONTANT_TROP_ELEVE',
          message:
            'Ce montant dépasse la limite autorisée. Contactez-nous pour finaliser cette commande.',
        });
      }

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
          message: COUPON_EXHAUSTED,
        });
      }

      const created = await tx.order.create({
        data: {
          clientRequestId: idempotencyKey,
          payloadHash,
          customerId: customerId ?? null,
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
        select: { id: true, seq: true, createdAt: true, total: true },
      });
      // Notification (cloche admin) pour chaque commande créée, dans la même
      // transaction : jamais de commande sans notification, ni l'inverse.
      await tx.adminNotification.create({
        data: {
          type: 'NEW_ORDER',
          orderId: created.id,
          message: `Nouvelle commande ${orderNumber(created.createdAt, created.seq)}`,
        },
      });
      return created;
    });

    // Une vente a toujours fait bouger le stock : la liste publique (statut,
    // quantités) doit être relue par les prochaines requêtes.
    this.cache.invalidate();
    return { ...order, created: true };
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
