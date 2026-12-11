import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Actor } from '../common/audit.js';
import { writeAudit } from '../common/audit.js';
import { formatMoney } from '../products/money.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import type { CreateCouponDto, CouponsQueryDto, UpdateCouponDto } from './coupons.dto.js';

function toView(coupon: {
  id: string;
  code: string;
  type: string;
  value: Prisma.Decimal;
  minSubtotal: Prisma.Decimal | null;
  startsAt: Date | null;
  endsAt: Date | null;
  usageLimit: number | null;
  usedCount: number;
  active: boolean;
}) {
  return {
    id: coupon.id,
    code: coupon.code,
    kind: coupon.type,
    value: coupon.type === 'PERCENT' ? coupon.value.toString() : formatMoney(coupon.value),
    minSubtotal: formatMoney(coupon.minSubtotal),
    startsAt: coupon.startsAt?.toISOString() ?? null,
    endsAt: coupon.endsAt?.toISOString() ?? null,
    usageLimit: coupon.usageLimit,
    usedCount: coupon.usedCount,
    active: coupon.active,
  };
}

/** Un pourcentage s'écrit de 1 à 100 ; les dates doivent se suivre. */
function checkValues(
  type: string,
  value: string,
  startsAt?: string | null,
  endsAt?: string | null,
) {
  if (type === 'PERCENT') {
    const percent = Number(value);
    if (!Number.isInteger(percent) || percent < 1 || percent > 100) {
      throw new BadRequestException('Le pourcentage doit être entre 1 et 100.');
    }
  }
  if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) {
    throw new BadRequestException('La date de fin doit suivre la date de début.');
  }
}

@Injectable()
export class CouponsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: CouponsQueryDto) {
    const search = query.search?.trim().toUpperCase();
    const rows = await this.prisma.coupon.findMany({
      where: search ? { code: { contains: search } } : undefined,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toView);
  }

  async create(dto: CreateCouponDto, actor: Actor) {
    checkValues(dto.type, dto.value, dto.startsAt, dto.endsAt);
    const existing = await this.prisma.coupon.findUnique({
      where: { code: dto.code },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('Ce code existe déjà.');
    }
    const coupon = await this.prisma.$transaction(async (tx) => {
      const created = await tx.coupon.create({
        data: {
          code: dto.code,
          type: dto.type,
          value: new Prisma.Decimal(dto.value),
          minSubtotal: dto.minSubtotal ? new Prisma.Decimal(dto.minSubtotal) : null,
          startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
          endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
          usageLimit: dto.usageLimit ?? null,
        },
      });
      await writeAudit(tx, actor, 'coupon.create', 'Coupon', created.id, {
        after: { code: created.code },
      });
      return created;
    });
    return toView(coupon);
  }

  async update(id: string, dto: UpdateCouponDto, actor: Actor) {
    const current = await this.prisma.coupon.findUnique({ where: { id } });
    if (!current) {
      throw new NotFoundException('Code promo introuvable.');
    }
    checkValues(
      current.type,
      dto.value ?? current.value.toString(),
      dto.startsAt ?? current.startsAt?.toISOString(),
      dto.endsAt ?? current.endsAt?.toISOString(),
    );
    const coupon = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.coupon.update({
        where: { id },
        data: {
          value: dto.value !== undefined ? new Prisma.Decimal(dto.value) : undefined,
          minSubtotal:
            dto.minSubtotal !== undefined
              ? dto.minSubtotal
                ? new Prisma.Decimal(dto.minSubtotal)
                : null
              : undefined,
          startsAt:
            dto.startsAt !== undefined
              ? dto.startsAt
                ? new Date(dto.startsAt)
                : null
              : undefined,
          endsAt:
            dto.endsAt !== undefined ? (dto.endsAt ? new Date(dto.endsAt) : null) : undefined,
          usageLimit: dto.usageLimit !== undefined ? dto.usageLimit : undefined,
          active: dto.active,
        },
      });
      await writeAudit(tx, actor, 'coupon.update', 'Coupon', id, {
        before: { active: current.active },
        after: { active: updated.active },
      });
      return updated;
    });
    return toView(coupon);
  }
}
