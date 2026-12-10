import { Injectable, NotFoundException } from '@nestjs/common';
import { Actor, writeAudit } from '../common/audit.js';
import { orderNumber } from '../common/order-number.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { NotificationsQueryDto } from './stock.dto.js';

const PAGE_SIZE = 25;

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Non lues d'abord, puis les plus récentes. */
  async list(query: NotificationsQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? PAGE_SIZE;
    const [total, rows] = await Promise.all([
      this.prisma.adminNotification.count(),
      this.prisma.adminNotification.findMany({
        orderBy: [
          { readAt: { sort: 'desc', nulls: 'first' } },
          { createdAt: 'desc' },
          { id: 'desc' },
        ],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          variant: { select: { productId: true, sku: true } },
          order: { select: { seq: true, createdAt: true } },
        },
      }),
    ]);
    return {
      total,
      page,
      pageSize,
      // LOW_STOCK/OUT_OF_STOCK portent une variante ; NEW_ORDER, une commande.
      items: rows.map((row) => ({
        id: row.id,
        type: row.type,
        message: row.message,
        read: row.readAt !== null,
        createdAt: row.createdAt,
        productId: row.variant?.productId ?? null,
        variantId: row.variantId,
        sku: row.variant?.sku ?? null,
        orderId: row.orderId,
        orderNumber: row.order
          ? orderNumber(row.order.createdAt, row.order.seq)
          : null,
      })),
    };
  }

  async unreadCount() {
    return {
      count: await this.prisma.adminNotification.count({
        where: { readAt: null },
      }),
    };
  }

  async read(id: string, actor: Actor) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.adminNotification.updateMany({
        where: { id, readAt: null },
        data: { readAt: new Date() },
      });
      if (count) {
        await writeAudit(
          tx,
          actor,
          'NOTIFICATION_READ',
          'AdminNotification',
          id,
        );
      } else if (!(await tx.adminNotification.count({ where: { id } }))) {
        throw new NotFoundException('Notification introuvable.');
      }
    });
  }

  async readAll(actor: Actor) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.adminNotification.updateMany({
        where: { readAt: null },
        data: { readAt: new Date() },
      });
      if (count) {
        await writeAudit(
          tx,
          actor,
          'NOTIFICATIONS_READ_ALL',
          'AdminNotification',
          'all',
          { after: { count } },
        );
      }
    });
  }
}
