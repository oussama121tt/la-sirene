// La file des échecs : les tâches de fond qui ont épuisé leurs essais. Réservée
// à l'administrateur ; le détail d'une erreur n'est jamais montré au public.
import {
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { BossService } from './boss.service.js';
import { DEAD_LETTER } from './jobs.constants.js';

interface FailedRow {
  id: string;
  task: string | null;
  attempts: number | null;
  error: unknown;
  failedAt: Date;
  data: unknown;
}

/** Jamais montré : la charge d'une tâche porte souvent des données de clients. */
const DATA_FIELDS = new Set([
  'email',
  'to',
  'address',
  'phone',
  'name',
  'customerId',
  'orderId',
]);

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Roles('ADMIN')
@Controller('admin/jobs')
export class FailedJobsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly boss: BossService,
  ) {}

  @Get('failed')
  async failed(@Query('limit') limit?: string) {
    const take = Math.min(
      Math.max(Number.parseInt(limit ?? '50', 10) || 50, 1),
      200,
    );
    const rows = await this.deadLetterRows(take);
    return { items: rows.map(toSummary) };
  }

  @Get('failed/:id')
  async detail(@Param('id') id: string) {
    const [row] = await this.deadLetterRows(1, id);
    if (!row) {
      throw new NotFoundException('Tâche introuvable.');
    }
    return {
      ...toSummary(row),
      // La charge elle-même n'est jamais montrée (voir DATA_FIELDS) : seules
      // ses clés techniques, utiles pour comprendre ce qui a échoué.
      dataKeys: dataKeysOf(row.data),
    };
  }

  @Post('failed/:id/relancer')
  @HttpCode(204)
  async retry(@Param('id') id: string) {
    if (!UUID_RE.test(id)) {
      throw new NotFoundException('Tâche introuvable.');
    }
    const boss = await this.boss.get();
    const moved = await boss.redrive(DEAD_LETTER, { ids: [id] });
    if (moved < 1) {
      throw new NotFoundException('Tâche introuvable.');
    }
  }

  private async deadLetterRows(take: number, id?: string): Promise<FailedRow[]> {
    // Absent tant que le worker n'a jamais démarré : aucun échec à montrer.
    const [{ exists }] = await this.prisma.$queryRaw<{ exists: boolean }[]>`
      SELECT to_regclass('pgboss.job') IS NOT NULL AS exists`;
    if (!exists) {
      return [];
    }
    if (id) {
      return this.prisma.$queryRaw<FailedRow[]>`
        SELECT id::text AS id,
               source_name AS task,
               source_retry_count AS attempts,
               source_output AS error,
               created_on AS "failedAt",
               data
          FROM pgboss.job
         WHERE name = ${DEAD_LETTER} AND id::text = ${id}
         LIMIT 1`;
    }
    return this.prisma.$queryRaw<FailedRow[]>`
      SELECT id::text AS id,
             source_name AS task,
             source_retry_count AS attempts,
             source_output AS error,
             created_on AS "failedAt",
             data
        FROM pgboss.job
       WHERE name = ${DEAD_LETTER}
       ORDER BY created_on DESC
       LIMIT ${take}`;
  }
}

function toSummary(row: FailedRow) {
  return {
    id: row.id,
    task: row.task,
    attempts: row.attempts,
    message: messageOf(row.error),
    failedAt: row.failedAt,
  };
}

/** Les noms des champs de la charge, jamais leur valeur. */
function dataKeysOf(data: unknown): string[] {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return [];
  }
  return Object.keys(data as Record<string, unknown>).filter(
    (key) => !DATA_FIELDS.has(key),
  );
}

/** Le texte d'une erreur, sans pile d'appels. */
function messageOf(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message: unknown }).message).slice(0, 500);
  }
  return typeof error === 'string' ? error.slice(0, 500) : '';
}
