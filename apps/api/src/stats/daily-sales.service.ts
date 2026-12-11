// Agrégat quotidien des ventes (étape 4.9) : recalculé EN ENTIER à partir des
// commandes de ce jour, jamais incrémenté — une commande annulée ou
// retournée après coup se retire donc d'elle-même au prochain recalcul,
// sans logique de « retrait » séparée à maintenir en synchronisation.
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { tunisDay, tunisDayBounds } from './tunis-day.js';

// Confirmée et au-delà (voir orders/order-status.ts) : une commande encore
// PENDING n'a jamais été honorée, elle ne compte pas.
const COUNTED_STATUSES = ['CONFIRMED', 'PREPARING', 'SHIPPED', 'DELIVERED'] as const;

@Injectable()
export class DailySalesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Jour civil à Tunis, « AAAA-MM-JJ ». Recalcul idempotent, rejouable. */
  async recomputeDay(day: string): Promise<void> {
    const { start, end } = tunisDayBounds(day);
    const orders = await this.prisma.order.findMany({
      where: { createdAt: { gte: start, lt: end } },
      select: {
        status: true,
        subtotal: true,
        discountAmount: true,
        couponCode: true,
        items: { select: { quantity: true } },
      },
    });

    let orderCount = 0;
    let cancelledCount = 0;
    let returnedCount = 0;
    let revenue = 0n;
    let itemsSold = 0;
    let couponUsedCount = 0;

    for (const order of orders) {
      if (order.status === 'CANCELLED') {
        cancelledCount++;
        continue;
      }
      if (order.status === 'RETURNED') {
        returnedCount++;
        continue;
      }
      if (!(COUNTED_STATUSES as readonly string[]).includes(order.status)) {
        continue; // PENDING : jamais honorée.
      }
      orderCount++;
      const net = order.subtotal.minus(order.discountAmount ?? 0);
      revenue += millimes(net);
      itemsSold += order.items.reduce((sum, item) => sum + item.quantity, 0);
      if (order.couponCode) {
        couponUsedCount++;
      }
    }

    await this.prisma.dailySales.upsert({
      where: { day },
      create: {
        day,
        orderCount,
        cancelledCount,
        returnedCount,
        revenue: dinars(revenue),
        itemsSold,
        couponUsedCount,
      },
      update: {
        orderCount,
        cancelledCount,
        returnedCount,
        revenue: dinars(revenue),
        itemsSold,
        couponUsedCount,
      },
    });
  }

  /** Rattrapage nocturne : hier et aujourd'hui (heure de Tunis). */
  async recomputeRecentDays(): Promise<void> {
    const today = tunisDay();
    const yesterday = tunisDay(new Date(Date.now() - 86_400_000));
    await this.recomputeDay(yesterday);
    await this.recomputeDay(today);
  }
}

/** Decimal(12,3) → millimes entiers, sans passer par un flottant. */
function millimes(value: { toFixed(decimals: number): string }): bigint {
  return BigInt(value.toFixed(3).replace('.', ''));
}

function dinars(millimesValue: bigint): string {
  const negative = millimesValue < 0n;
  const abs = negative ? -millimesValue : millimesValue;
  return `${negative ? '-' : ''}${abs / 1000n}.${String(abs % 1000n).padStart(3, '0')}`;
}
