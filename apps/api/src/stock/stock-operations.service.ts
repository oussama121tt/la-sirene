// Réceptions, corrections et retours envoyés par l'admin.
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { CacheInvalidationService } from '../cache-invalidation/cache-invalidation.service.js';
import { Actor, writeAudit } from '../common/audit.js';
import { Prisma } from '../generated/prisma/client.js';
import type { AdminRole } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { Applied, StockError, StockService } from './stock.service.js';
import type {
  AdjustmentDto,
  ReceptionDto,
  ReceptionLineDto,
  ReturnDto,
} from './stock.dto.js';

type Tx = Prisma.TransactionClient;

export interface OperationResult {
  /** Nombre d'articles concernés (somme des écarts, en valeur absolue). */
  articles: number;
  lines: Applied[];
}

export interface Author {
  actor: Actor;
  role: AdminRole;
  /** En-tête Idempotency-Key. */
  key: string | undefined;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Plusieurs envois simultanés attendent leur tour plutôt que d'échouer.
const TRANSACTION = { maxWait: 15_000, timeout: 20_000 };

function fieldError(field: string, message: string) {
  return { message, errors: { [field]: message } };
}

/** Même contenu, même empreinte, quel que soit l'ordre des champs. */
function fingerprint(kind: string, payload: unknown): string {
  const stable = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(stable)
      : value && typeof value === 'object'
        ? Object.fromEntries(
            Object.entries(value)
              .filter(([, entry]) => entry !== undefined)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([name, entry]) => [name, stable(entry)]),
          )
        : value;
  return createHash('sha256')
    .update(JSON.stringify([kind, stable(payload)]))
    .digest('hex');
}

function summary(lines: Applied[]): OperationResult {
  return {
    articles: lines.reduce((sum, line) => sum + Math.abs(line.delta), 0),
    lines,
  };
}

@Injectable()
export class StockOperationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheInvalidationService,
  ) {}

  /** Plusieurs lignes, une transaction : tout passe ou rien. */
  reception(dto: ReceptionDto, author: Author) {
    const priced = dto.lines.some(
      (line) =>
        line.costPrice !== undefined || line.updateCostPrice !== undefined,
    );
    if (priced && author.role !== 'ADMIN') {
      throw new ForbiddenException(
        'Seul un administrateur peut saisir le prix d’achat.',
      );
    }
    const lines = this.merge(dto.lines);
    return this.once('RECEPTION', dto, author, async (tx, operationId) => {
      const applied: Applied[] = [];
      for (const line of lines) {
        applied.push(
          await this.apply(
            tx,
            line.variantId,
            { delta: line.quantity },
            {
              reason: 'RESTOCK',
              note: dto.note ?? null,
              reference: dto.reference ?? null,
              costPrice: line.costPrice ?? null,
              actorId: author.actor.actorId,
              operationId,
            },
          ),
        );
        if (line.updateCostPrice && line.costPrice) {
          await this.updateCost(tx, line, author.actor);
        }
      }
      await writeAudit(
        tx,
        author.actor,
        'STOCK_RECEPTION',
        'StockOperation',
        operationId,
        { after: { reference: dto.reference ?? null, lines: applied } },
      );
      return summary(applied);
    });
  }

  adjustment(dto: AdjustmentDto, author: Author) {
    const counted = dto.counted !== undefined;
    if (counted === (dto.delta !== undefined)) {
      throw new BadRequestException(
        fieldError(
          'delta',
          'Indiquez soit la quantité comptée, soit la quantité à ajouter ou retirer.',
        ),
      );
    }
    if (!counted && dto.delta === 0) {
      throw new BadRequestException(
        fieldError('delta', 'La quantité ne peut pas être nulle.'),
      );
    }
    if (dto.motif === 'OTHER' && !dto.note) {
      throw new BadRequestException(
        fieldError('note', 'Précisez le motif dans la note.'),
      );
    }
    return this.once('ADJUSTMENT', dto, author, async (tx, operationId) => {
      const applied = await this.apply(
        tx,
        dto.variantId,
        counted ? { counted: dto.counted! } : { delta: dto.delta! },
        {
          reason: 'ADJUSTMENT',
          motif: dto.motif,
          note: dto.note ?? null,
          actorId: author.actor.actorId,
          operationId,
        },
      );
      // Inventaire sans écart : rien à enregistrer.
      if (applied.delta !== 0) {
        await this.audit(tx, author.actor, 'STOCK_ADJUSTMENT', applied, {
          motif: dto.motif,
          note: dto.note ?? null,
        });
      }
      return summary([applied]);
    });
  }

  customerReturn(dto: ReturnDto, author: Author) {
    return this.once('RETURN', dto, author, async (tx, operationId) => {
      const applied = await this.apply(
        tx,
        dto.variantId,
        { delta: dto.quantity },
        {
          reason: 'RETURN',
          note: dto.note ?? null,
          actorId: author.actor.actorId,
          operationId,
        },
      );
      await this.audit(tx, author.actor, 'STOCK_RETURN', applied, {
        note: dto.note ?? null,
      });
      return summary([applied]);
    });
  }

  /**
   * Applique une opération une seule fois. La clé est enregistrée AVANT le
   * travail : un second envoi simultané attend sur l'index unique, puis
   * reçoit le résultat du premier. Une opération refusée est annulée avec sa
   * clé, qui peut resservir.
   */
  private async once(
    kind: string,
    payload: object,
    { actor, key }: Author,
    work: (tx: Tx, operationId: string) => Promise<OperationResult>,
  ): Promise<OperationResult> {
    if (!key || !UUID.test(key)) {
      throw new BadRequestException(
        'En-tête Idempotency-Key manquant ou invalide (UUID attendu).',
      );
    }
    const idempotencyKey = key.toLowerCase();
    const payloadHash = fingerprint(kind, payload);
    let publicStockChanged = false;
    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const operation = await tx.stockOperation.create({
          data: {
            key: idempotencyKey,
            actorId: actor.actorId,
            kind,
            payloadHash,
          },
        });
        const ids =
          kind === 'RECEPTION'
            ? (payload as { lines: { variantId: string }[] }).lines.map(
                (line) => line.variantId,
              )
            : [(payload as { variantId: string }).variantId];
        const before = await tx.productVariant.findMany({
          where: { id: { in: ids } },
          select: {
            id: true,
            productId: true,
            stock: true,
            lowStockThreshold: true,
            availability: true,
          },
        });
        const result = await work(tx, operation.id);
        const after = await tx.productVariant.findMany({
          where: { id: { in: ids } },
          select: {
            id: true,
            productId: true,
            stock: true,
            lowStockThreshold: true,
            availability: true,
          },
        });
        const afterById = new Map(after.map((row) => [row.id, row]));
        publicStockChanged = before.some((row) => {
          const updated = afterById.get(row.id);
          if (!updated) return true;
          const state = (v: typeof row) =>
            v.stock > v.lowStockThreshold
              ? 'IN_STOCK'
              : v.stock > 0
                ? 'LOW_STOCK'
                : v.availability;
          return state(row) !== state(updated);
        });
        await tx.stockOperation.update({
          where: { id: operation.id },
          data: { result: result as unknown as Prisma.InputJsonValue },
        });
        return result;
      }, TRANSACTION);
      if (publicStockChanged) this.cache.invalidate();
      return result;
    } catch (error) {
      const duplicate =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002';
      const known = duplicate
        ? await this.prisma.stockOperation.findUnique({
            where: { key: idempotencyKey },
          })
        : null;
      if (!known) {
        throw error;
      }
      if (
        known.actorId !== actor.actorId ||
        known.payloadHash !== payloadHash
      ) {
        throw new ConflictException(
          'Cette clé d’envoi a déjà servi à une autre opération.',
        );
      }
      return known.result as unknown as OperationResult;
    }
  }

  /**
   * Lignes de la même variante additionnées, puis triées : deux réceptions
   * simultanées verrouillent les lignes dans le même ordre.
   */
  private merge(lines: ReceptionLineDto[]): ReceptionLineDto[] {
    const merged = new Map<string, ReceptionLineDto>();
    for (const line of lines) {
      if (line.updateCostPrice && !line.costPrice) {
        throw new BadRequestException(
          fieldError('lines', 'Saisissez le prix d’achat à appliquer.'),
        );
      }
      const known = merged.get(line.variantId);
      if (known && known.costPrice !== line.costPrice) {
        throw new BadRequestException(
          fieldError('lines', 'Une variante figure avec deux prix d’achat.'),
        );
      }
      merged.set(line.variantId, {
        variantId: line.variantId,
        costPrice: line.costPrice,
        quantity: (known?.quantity ?? 0) + line.quantity,
        updateCostPrice: known?.updateCostPrice || line.updateCostPrice,
      });
    }
    return [...merged.values()].sort((a, b) =>
      a.variantId.localeCompare(b.variantId),
    );
  }

  private async apply(
    tx: Tx,
    ...args: Parameters<typeof StockService.apply> extends [
      unknown,
      ...infer Rest,
    ]
      ? Rest
      : never
  ) {
    try {
      return await StockService.apply(tx, ...args);
    } catch (error) {
      if (!(error instanceof StockError)) {
        throw error;
      }
      if (error.code === 'NOT_FOUND') {
        throw new NotFoundException('Variante introuvable.');
      }
      throw new UnprocessableEntityException({
        statusCode: 422,
        code: 'NEGATIVE_STOCK',
        message: `Stock insuffisant : il en reste ${error.stock}.`,
      });
    }
  }

  private async updateCost(tx: Tx, line: ReceptionLineDto, actor: Actor) {
    const before = await tx.productVariant.findUniqueOrThrow({
      where: { id: line.variantId },
      select: { productId: true, sku: true, costPrice: true },
    });
    await tx.productVariant.update({
      where: { id: line.variantId },
      data: { costPrice: line.costPrice },
    });
    await writeAudit(
      tx,
      actor,
      'VARIANT_UPDATED',
      'Product',
      before.productId,
      {
        before: {
          sku: before.sku,
          costPrice: before.costPrice?.toFixed(3) ?? null,
        },
        after: { sku: before.sku, costPrice: line.costPrice },
      },
    );
  }

  private audit(
    tx: Tx,
    actor: Actor,
    action: string,
    applied: Applied,
    extra: object,
  ) {
    const { variantId, stockBefore, stockAfter } = applied;
    return writeAudit(tx, actor, action, 'ProductVariant', variantId, {
      before: { stock: stockBefore },
      after: { stock: stockAfter, ...extra },
    });
  }
}
