import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Actor } from '../common/audit.js';
import { writeAudit } from '../common/audit.js';
import { orderNumber } from '../common/order-number.js';
import { formatMoney } from '../products/money.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmailService } from '../email/email.service.js';
import { SettingsService } from '../settings/settings.service.js';
import { CacheInvalidationService } from '../cache-invalidation/cache-invalidation.service.js';
import { JOB } from '../jobs/jobs.constants.js';
import { BossService } from '../jobs/boss.service.js';
import { tunisDay } from '../stats/tunis-day.js';
import { StockService } from '../stock/stock.service.js';
import { canTransition, paysOn, restocksOn } from './order-status.js';
import type { AddNoteDto, ChangeStatusDto, OrdersQueryDto } from './admin-orders.dto.js';
import type { OrderStatus, Prisma } from '../generated/prisma/client.js';

const PAGE_SIZE = 25;

const periodStart = (period: string | undefined, now: Date) => {
  if (period === 'today') {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  if (period === '7d') {
    return new Date(now.getTime() - 7 * 86_400_000);
  }
  if (period === '30d') {
    return new Date(now.getTime() - 30 * 86_400_000);
  }
  return undefined;
};

/** Un numéro recherché (« LS-2026-000123 » ou juste « 123 »), sinon null. */
function searchedSeq(search: string): number | null {
  const match = /(\d{1,9})$/.exec(search.trim());
  if (!match) {
    return null;
  }
  const seq = Number(match[1]);
  return Number.isSafeInteger(seq) && seq > 0 ? seq : null;
}

const ORDER_LIST_SELECT = {
  id: true,
  seq: true,
  createdAt: true,
  status: true,
  fullName: true,
  phone: true,
  governorate: true,
  total: true,
  paidAt: true,
  items: { select: { quantity: true } },
} satisfies Prisma.OrderSelect;

type OrderListRow = Prisma.OrderGetPayload<{ select: typeof ORDER_LIST_SELECT }>;

function toListItem(order: OrderListRow) {
  return {
    id: order.id,
    number: orderNumber(order.createdAt, order.seq),
    createdAt: order.createdAt.toISOString(),
    customerName: order.fullName,
    phone: order.phone,
    governorate: order.governorate,
    itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
    total: formatMoney(order.total),
    status: order.status,
    paymentStatus: order.paidAt ? 'PAID' : 'UNPAID',
  };
}

@Injectable()
export class AdminOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly settings: SettingsService,
    private readonly cache: CacheInvalidationService,
    private readonly boss: BossService,
  ) {}

  private where(query: OrdersQueryDto, now = new Date()): Prisma.OrderWhereInput {
    const search = query.search?.trim();
    const seq = search ? searchedSeq(search) : null;
    return {
      status: query.status,
      governorate: query.governorate,
      createdAt: { gte: periodStart(query.period, now) },
      OR: search
        ? [
            { fullName: { contains: search, mode: 'insensitive' } },
            { phone: { contains: search.replace(/\D/g, '') || search } },
            ...(seq !== null ? [{ seq }] : []),
          ]
        : undefined,
    };
  }

  async list(query: OrdersQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? PAGE_SIZE;
    const where = this.where(query);
    const [total, rows, counted] = await Promise.all([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        select: ORDER_LIST_SELECT,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.order.groupBy({
        by: ['status'],
        where: { ...where, status: undefined },
        _count: true,
      }),
    ]);
    const counts: Partial<Record<OrderStatus, number>> = {};
    for (const row of counted) {
      counts[row.status] = row._count;
    }
    return {
      items: rows.map(toListItem),
      total,
      page,
      pageSize,
      counts,
    };
  }

  async detail(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        events: { orderBy: { createdAt: 'asc' } },
        notes: { orderBy: { createdAt: 'asc' }, include: { author: true } },
        customer: { select: { id: true, email: true } },
      },
    });
    if (!order) {
      throw new NotFoundException('Commande introuvable.');
    }
    return {
      ...toListItem(order),
      lines: order.items.map((item) => ({
        name: item.productName,
        variantLabel: item.variantLabel,
        sku: item.sku,
        quantity: item.quantity,
        unitPrice: formatMoney(item.unitPrice),
        lineTotal: formatMoney(item.unitPrice.mul(item.quantity)),
      })),
      email: order.email,
      address: order.address,
      city: order.city,
      note: order.note,
      subtotal: formatMoney(order.subtotal),
      discount: formatMoney(order.discountAmount),
      couponCode: order.couponCode,
      deliveryFee: formatMoney(order.deliveryFee),
      hasAccount: order.customerId !== null,
      events: order.events.map((event) => ({
        status: event.status,
        at: event.createdAt.toISOString(),
        note: event.note,
      })),
      internalNotes: order.notes.map((note) => ({
        authorName: note.author.name,
        at: note.createdAt.toISOString(),
        text: note.text,
      })),
    };
  }

  async changeStatus(id: string, dto: ChangeStatusDto, actor: Actor) {
    const result = await this.prisma.$transaction(async (tx) => {
      const current = await tx.order.findUnique({
        where: { id },
        select: {
          status: true,
          seq: true,
          createdAt: true,
          email: true,
          items: { select: { variantId: true, quantity: true } },
        },
      });
      if (!current) {
        throw new NotFoundException('Commande introuvable.');
      }
      if (!canTransition(current.status, dto.to)) {
        throw new ConflictException(
          `Impossible de passer de « ${current.status} » à « ${dto.to} ».`,
        );
      }
      // Conditionné sur le statut lu : une autre requête qui aurait déjà
      // changé la commande fait échouer celle-ci (0 ligne) plutôt que de
      // la rejouer sur un état dépassé.
      const updated = await tx.order.updateMany({
        where: { id, status: current.status },
        data: {
          status: dto.to,
          paidAt: paysOn(dto.to) ? new Date() : undefined,
        },
      });
      if (updated.count === 0) {
        throw new ConflictException(
          'Cette commande a été modifiée entre-temps. Rechargez la page.',
        );
      }

      const note =
        dto.reason === 'other' ? dto.note : REASON_LABELS[dto.reason ?? ''];
      await tx.orderStatusEvent.create({
        data: { orderId: id, status: dto.to, note: note ?? null },
      });

      if (restocksOn(dto.to) && dto.restock !== false) {
        const number = orderNumber(current.createdAt, current.seq);
        for (const item of current.items) {
          if (!item.variantId) {
            continue;
          }
          await StockService.apply(
            tx,
            item.variantId,
            { delta: item.quantity },
            {
              reason: 'RETURN',
              note: `Commande ${number} : ${ORDER_STATUS_LABELS[dto.to]}.`,
              actorId: actor.actorId,
            },
          );
        }
      }

      await writeAudit(tx, actor, 'order.status', 'Order', id, {
        before: { status: current.status },
        after: { status: dto.to },
      });

      return {
        email: current.email,
        number: orderNumber(current.createdAt, current.seq),
        createdAt: current.createdAt,
      };
    });

    this.cache.invalidate();
    await this.notify(dto.to, result.email, result.number);
    // Étape 4.9 : jamais fatal, le worker rattrape de toute façon chaque nuit.
    const day = tunisDay(result.createdAt);
    await this.boss
      .get()
      .then((boss) =>
        boss.send(JOB.statsDay, { day }, { singletonKey: day, singletonSeconds: 5 }),
      )
      .catch(() => undefined);
  }

  async addNote(id: string, dto: AddNoteDto, actor: Actor) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!order) {
      throw new NotFoundException('Commande introuvable.');
    }
    await this.prisma.orderNote.create({
      data: { orderId: id, authorId: actor.actorId, text: dto.text },
    });
  }

  /** Jamais fatal : la commande est déjà changée, l'e-mail n'est qu'un
   *  à-côté (et déjà limité en débit par EmailService). */
  private async notify(
    to: OrderStatus,
    email: string | null,
    number: string,
  ) {
    if (!email || (to !== 'SHIPPED' && to !== 'CANCELLED')) {
      return;
    }
    try {
      const settings = await this.settings.row();
      if (to === 'SHIPPED' && settings.emailOrderShipped) {
        await this.email.send('commande-expediee', email, { orderNumber: number });
      } else if (to === 'CANCELLED' && settings.emailOrderCancelled) {
        await this.email.send('commande-annulee', email, { orderNumber: number });
      }
    } catch {
      // Déjà journalisé par EmailService ; une panne d'e-mail ne doit
      // jamais faire échouer le changement de statut (déjà validé).
    }
  }
}

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'En attente de confirmation',
  CONFIRMED: 'Confirmée',
  PREPARING: 'En préparation',
  SHIPPED: 'Expédiée',
  DELIVERED: 'Livrée',
  CANCELLED: 'Annulée',
  RETURNED: 'Retournée',
};

const REASON_LABELS: Record<string, string> = {
  unreachable: 'Client injoignable',
  customer_cancelled: 'Client a annulé',
  out_of_stock: 'Produit indisponible',
  wrong_address: 'Adresse erronée',
};
