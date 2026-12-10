// Envoie l'e-mail « de retour en stock », une seule fois par inscription,
// puis supprime la ligne : jamais de second envoi. Appelé par le worker.
import { Injectable } from '@nestjs/common';
import { EmailService } from '../email/email.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Un lot par passage : jamais tout le fichier d'un coup. */
const BATCH_SIZE = 50;

@Injectable()
export class RestockAlertEmailsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  /** Renvoie le nombre d'e-mails mis en file. */
  async run(): Promise<number> {
    const siteUrl = process.env.SITE_PUBLIC_URL ?? 'http://localhost:3000';
    const due = await this.prisma.restockAlert.findMany({
      where: { variant: { stock: { gt: 0 } } },
      take: BATCH_SIZE,
      include: {
        variant: {
          select: { label: true, product: { select: { name: true, slug: true } } },
        },
      },
    });
    let queued = 0;
    for (const alert of due) {
      const product = alert.variant.label
        ? `${alert.variant.product.name} — ${alert.variant.label}`
        : alert.variant.product.name;
      const result = await this.email.send('produit-de-retour', alert.email, {
        product,
        productUrl: `${siteUrl}/produit/${alert.variant.product.slug}`,
      });
      // Succès ou refus (adresse invalide, limite) : une seule tentative,
      // la ligne part toujours pour ne jamais relancer la même alerte. Déjà
      // supprimée par un autre passage : rien à faire.
      await this.prisma.restockAlert
        .delete({ where: { id: alert.id } })
        .catch(() => undefined);
      if (result.status === 'QUEUED') queued += 1;
    }
    return queued;
  }
}
