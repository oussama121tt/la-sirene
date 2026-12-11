import { Injectable, NotFoundException } from '@nestjs/common';
import type { Actor } from '../common/audit.js';
import { writeAudit } from '../common/audit.js';
import { CacheInvalidationService } from '../cache-invalidation/cache-invalidation.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ReviewStatus } from '../generated/prisma/client.js';
import type { RejectReviewDto } from './reviews.dto.js';
import { recomputeReviewAggregate } from './review-summary.js';

@Injectable()
export class AdminReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheInvalidationService,
  ) {}

  async list(status?: ReviewStatus) {
    const [items, counts] = await Promise.all([
      this.prisma.review.findMany({
        where: status ? { status } : undefined,
        orderBy: { createdAt: 'desc' },
        include: {
          product: { select: { name: true } },
          customer: { select: { fullName: true } },
        },
      }),
      this.prisma.review.groupBy({ by: ['status'], _count: true }),
    ]);
    return {
      items: items.map((review) => ({
        id: review.id,
        productId: review.productId,
        productName: review.product.name,
        authorName: review.customer.fullName,
        rating: review.rating,
        title: review.title ?? '',
        text: review.body,
        createdAt: review.createdAt,
        status: review.status,
      })),
      counts: Object.fromEntries(
        counts.map((row) => [row.status, row._count]),
      ) as Partial<Record<ReviewStatus, number>>,
    };
  }

  async approve(id: string, actor: Actor) {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.review.findUnique({ where: { id } });
      if (!current) {
        throw new NotFoundException('Avis introuvable.');
      }
      await tx.review.update({
        where: { id },
        data: { status: 'APPROVED', rejectReason: null },
      });
      await recomputeReviewAggregate(tx, current.productId);
      await writeAudit(tx, actor, 'review.approve', 'Review', id, {
        before: { status: current.status },
        after: { status: 'APPROVED' },
      });
      this.cache.invalidate();
    });
  }

  async reject(id: string, dto: RejectReviewDto, actor: Actor) {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.review.findUnique({ where: { id } });
      if (!current) {
        throw new NotFoundException('Avis introuvable.');
      }
      const wasApproved = current.status === 'APPROVED';
      await tx.review.update({
        where: { id },
        data: { status: 'REJECTED', rejectReason: dto.reason },
      });
      if (wasApproved) {
        await recomputeReviewAggregate(tx, current.productId);
      }
      await writeAudit(tx, actor, 'review.reject', 'Review', id, {
        before: { status: current.status },
        after: { status: 'REJECTED', reason: dto.reason },
      });
      if (wasApproved) {
        this.cache.invalidate();
      }
    });
  }
}
