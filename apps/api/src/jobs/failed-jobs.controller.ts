// La file des échecs : les tâches de fond qui ont épuisé leurs essais. Réservée
// à l'administrateur ; le détail d'une erreur n'est jamais montré au public.
import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { DEAD_LETTER } from './jobs.constants.js';

interface FailedRow {
  id: string;
  task: string | null;
  attempts: number | null;
  error: unknown;
  failedAt: Date;
}

@Roles('ADMIN')
@Controller('admin/jobs')
export class FailedJobsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('failed')
  async failed(@Query('limit') limit?: string) {
    const take = Math.min(
      Math.max(Number.parseInt(limit ?? '50', 10) || 50, 1),
      200,
    );
    // Absent tant que le worker n'a jamais démarré : aucune échec à montrer.
    const [{ exists }] = await this.prisma.$queryRaw<{ exists: boolean }[]>`
      SELECT to_regclass('pgboss.job') IS NOT NULL AS exists`;
    if (!exists) {
      return { items: [] };
    }
    const rows = await this.prisma.$queryRaw<FailedRow[]>`
      SELECT id::text AS id,
             source_name AS task,
             source_retry_count AS attempts,
             source_output AS error,
             created_on AS "failedAt"
        FROM pgboss.job
       WHERE name = ${DEAD_LETTER}
       ORDER BY created_on DESC
       LIMIT ${take}`;
    return {
      items: rows.map((row) => ({
        id: row.id,
        task: row.task,
        attempts: row.attempts,
        message: messageOf(row.error),
        failedAt: row.failedAt,
      })),
    };
  }
}

/** Le texte d'une erreur, sans pile d'appels. */
function messageOf(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message: unknown }).message).slice(0, 500);
  }
  return typeof error === 'string' ? error.slice(0, 500) : '';
}
