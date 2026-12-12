import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { CreateReviewDto, UpdateReviewDto } from './reviews.dto.js';
import { assertHuman } from '../common/anti-spam.js';
import { recomputeReviewAggregate } from './review-summary.js';
import { CacheInvalidationService } from '../cache-invalidation/cache-invalidation.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const PAGE_SIZE = 5;

/** « Amira Ben Salah » → « Amira B. » : jamais le nom complet publiquement. */
export function displayName(fullName: string): string {
  const [first, ...rest] = fullName.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last.charAt(0).toUpperCase()}.` : first;
}

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheInvalidationService,
  ) {}

  async publicList(slug: string, page = 1) {
    const product = await this.prisma.product.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException('Produit introuvable.');
    }
    const [items, total] = await Promise.all([
      this.prisma.review.findMany({
        where: { productId: product.id, status: 'APPROVED' },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: { customer: { select: { fullName: true } } },
      }),
      this.prisma.review.count({
        where: { productId: product.id, status: 'APPROVED' },
      }),
    ]);
    return {
      items: items.map((review) => ({
        id: review.id,
        authorName: displayName(review.customer.fullName),
        rating: review.rating,
        title: review.title,
        body: review.body,
        createdAt: review.createdAt,
        verifiedPurchase: review.verifiedPurchase,
      })),
      total,
      page,
      pageSize: PAGE_SIZE,
    };
  }

  async mine(customerId: string, productId: string) {
    return this.prisma.review.findUnique({
      where: { productId_customerId: { productId, customerId } },
    });
  }

  private async verifiedPurchase(customerId: string, productId: string) {
    const order = await this.prisma.order.findFirst({
      where: {
        customerId,
        status: 'DELIVERED',
        items: { some: { variant: { productId } } },
      },
      select: { id: true },
    });
    return order !== null;
  }

  async create(customerId: string, dto: CreateReviewDto) {
    assertHuman(dto, 3000, 'Avis invalide.');
    const product = await this.prisma.product.findUnique({
      where: { id: dto.productId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException('Produit introuvable.');
    }
    const existing = await this.prisma.review.findUnique({
      where: {
        productId_customerId: { productId: dto.productId, customerId },
      },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(
        'Un avis existe déjà pour ce produit : modifiez-le plutôt.',
      );
    }
    const verifiedPurchase = await this.verifiedPurchase(
      customerId,
      dto.productId,
    );
    const review = await this.prisma.review.create({
      data: {
        productId: dto.productId,
        customerId,
        rating: dto.rating,
        title: dto.title ?? null,
        body: dto.body,
        verifiedPurchase,
      },
    });
    return review;
  }

  async update(customerId: string, id: string, dto: UpdateReviewDto) {
    const current = await this.prisma.review.findUnique({ where: { id } });
    if (!current || current.customerId !== customerId) {
      throw new NotFoundException('Avis introuvable.');
    }
    const wasApproved = current.status === 'APPROVED';
    const verifiedPurchase = await this.verifiedPurchase(
      customerId,
      current.productId,
    );
    const updated = await this.prisma.$transaction(async (tx) => {
      const review = await tx.review.update({
        where: { id },
        // Modifié : repasse en attente, sauf la vérification d'achat
        // (recalculée : une livraison a pu arriver depuis).
        data: {
          rating: dto.rating,
          title: dto.title ?? null,
          body: dto.body,
          verifiedPurchase,
          status: 'PENDING',
          rejectReason: null,
        },
      });
      if (wasApproved) {
        await recomputeReviewAggregate(tx, current.productId);
      }
      return review;
    });
    if (wasApproved) {
      this.cache.invalidate();
    }
    return updated;
  }
}
