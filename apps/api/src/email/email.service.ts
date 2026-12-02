// Envoi d'e-mails : jamais pendant une requête. On vérifie les limites, on
// journalise, puis on dépose une tâche que le worker exécute (EmailDelivery).
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import type { Env } from '../config/env.validation.js';
import { BossService } from '../jobs/boss.service.js';
import { JOB } from '../jobs/jobs.constants.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { isDeliverableEmail, maskEmail } from './mask.js';
import { render, type EmailTemplate } from './templates/index.js';

const HOUR_MS = 60 * 60_000;
const DAY_MS = 24 * HOUR_MS;

export interface EmailJob {
  logId: string;
  template: EmailTemplate;
  to: string;
  data: unknown;
}

export type SendResult =
  | { status: 'QUEUED'; logId: string }
  | { status: 'LIMITED'; logId: string }
  | { status: 'REFUSED' };

export const hashAddress = (address: string) =>
  createHash('sha256').update(address.trim().toLowerCase()).digest('hex');

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly boss: BossService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /**
   * Met un e-mail en file. « LIMITED » : un plafond est atteint, rien ne part
   * (par adresse et par jour, ou en tout et par heure). « REFUSED » : adresse
   * invalide ou données inutilisables.
   */
  async send(
    template: EmailTemplate,
    to: string,
    data: unknown,
  ): Promise<SendResult> {
    const address = to.trim().toLowerCase();
    if (!isDeliverableEmail(address)) {
      return { status: 'REFUSED' };
    }
    try {
      // Les données sont vérifiées maintenant : une erreur de programmation se
      // voit tout de suite, pas dans la file.
      render(template, data);
    } catch (error) {
      this.logger.error(
        `Modèle d'e-mail refusé : ${template}`,
        error instanceof Error ? error.message : String(error),
      );
      return { status: 'REFUSED' };
    }

    const toHash = hashAddress(address);
    const now = Date.now();
    const counted = { in: ['QUEUED', 'SENT'] as ('QUEUED' | 'SENT')[] };
    const [perAddress, total] = await Promise.all([
      this.prisma.emailLog.count({
        where: {
          toHash,
          status: counted,
          createdAt: { gte: new Date(now - DAY_MS) },
        },
      }),
      this.prisma.emailLog.count({
        where: {
          status: counted,
          createdAt: { gte: new Date(now - HOUR_MS) },
        },
      }),
    ]);
    const limited =
      perAddress >=
        this.config.get('EMAIL_LIMIT_PER_ADDRESS_PER_DAY', { infer: true }) ||
      total >= this.config.get('EMAIL_LIMIT_PER_HOUR', { infer: true });
    const log = await this.prisma.emailLog.create({
      data: {
        template,
        toMasked: maskEmail(address),
        toHash,
        status: limited ? 'LIMITED' : 'QUEUED',
      },
    });
    if (limited) {
      this.logger.warn(`E-mail refusé par une limite d'envoi : ${template}`);
      return { status: 'LIMITED', logId: log.id };
    }
    const boss = await this.boss.get('client');
    const job: EmailJob = { logId: log.id, template, to: address, data };
    await boss.send(JOB.email, job);
    return { status: 'QUEUED', logId: log.id };
  }
}
