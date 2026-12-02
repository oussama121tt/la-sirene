// L'envoi réel, dans le worker : rédige le message, le remet au transport et
// met le journal à jour. Une erreur est relancée : pg-boss réessaie.
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmailTransport } from './email-transport.js';
import type { EmailJob } from './email.service.js';
import { isTemplate, render } from './templates/index.js';

@Injectable()
export class EmailDeliveryService {
  private readonly logger = new Logger(EmailDeliveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly transport: EmailTransport,
  ) {}

  async deliver(job: EmailJob): Promise<void> {
    if (!isTemplate(job.template)) {
      await this.mark(job.logId, 'FAILED', 'Modèle inconnu.');
      return; // Rien à réessayer : le modèle n'existera pas plus tard.
    }
    try {
      const message = render(job.template, job.data);
      await this.transport.send({ to: job.to, ...message });
    } catch (error) {
      // Le message d'erreur du serveur peut citer l'adresse : on n'en garde
      // que le code.
      const code = (error as { code?: unknown })?.code;
      await this.mark(
        job.logId,
        'FAILED',
        `Envoi impossible${typeof code === 'string' ? ` (${code})` : ''}.`,
      );
      this.logger.error(`Envoi d'e-mail impossible : ${job.template}`);
      throw error;
    }
    await this.mark(job.logId, 'SENT', null);
  }

  private async mark(
    logId: string,
    status: 'SENT' | 'FAILED',
    error: string | null,
  ) {
    await this.prisma.emailLog
      .update({
        where: { id: logId },
        data: { status, error, sentAt: status === 'SENT' ? new Date() : null },
      })
      .catch(() => undefined);
  }
}
