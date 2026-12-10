// Les alertes de stock (bas, rupture) et de nouvelle commande sont aussi
// envoyées par e-mail à l'administrateur, une seule fois chacune : le champ
// « delivery » de la notification passe de PENDING à SENT. Appelé par le
// worker.
import { Injectable } from '@nestjs/common';
import { orderNumber } from '../common/order-number.js';
import { EmailService } from '../email/email.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';

/** Une alerte plus ancienne que cela n'est plus d'actualité. */
const MAX_AGE_MS = 24 * 60 * 60_000;

@Injectable()
export class NotificationEmailsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly settings: SettingsService,
  ) {}

  /** Renvoie le nombre d'e-mails mis en file. */
  async run(now = new Date()): Promise<number> {
    const { adminAlertEmail } = await this.settings.row();
    if (!adminAlertEmail) {
      return 0; // Pas d'adresse : rien n'est envoyé, rien n'est perdu.
    }
    const pending = await this.prisma.adminNotification.findMany({
      where: {
        delivery: 'PENDING',
        createdAt: { gte: new Date(now.getTime() - MAX_AGE_MS) },
      },
      orderBy: { createdAt: 'asc' },
      take: 50,
      include: {
        variant: {
          select: {
            sku: true,
            label: true,
            stock: true,
            product: { select: { name: true } },
          },
        },
        order: { select: { seq: true, createdAt: true, total: true } },
      },
    });
    let queued = 0;
    for (const notification of pending) {
      const { variant, order } = notification;
      let result;
      if (notification.type === 'NEW_ORDER') {
        if (!order) continue; // Commande supprimée depuis : rien à envoyer.
        result = await this.email.send('nouvelle-commande', adminAlertEmail, {
          orderNumber: orderNumber(order.createdAt, order.seq),
          total: order.total.toFixed(3),
        });
      } else {
        if (!variant) continue; // Variante supprimée depuis.
        const product = variant.label
          ? `${variant.product.name} — ${variant.label}`
          : variant.product.name;
        result = await this.email.send(
          notification.type === 'OUT_OF_STOCK' ? 'rupture-de-stock' : 'stock-bas',
          adminAlertEmail,
          { product, sku: variant.sku, stock: variant.stock },
        );
      }
      const sent = result.status === 'QUEUED';
      // Une seule tentative par alerte : refusée par une limite ou invalide,
      // elle est marquée en échec et ne sera pas renvoyée.
      await this.prisma.adminNotification.update({
        where: { id: notification.id },
        data: { delivery: sent ? 'SENT' : 'FAILED' },
      });
      if (sent) queued += 1;
    }
    return queued;
  }
}
