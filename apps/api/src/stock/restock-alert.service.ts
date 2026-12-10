// Un client se fait prévenir, par e-mail (jamais SMS, voir CLAUDE.md), quand
// une variante en rupture revient en stock. L'envoi (unique, puis la ligne
// est supprimée) est fait par le worker, voir restock-alert-emails.service.ts.
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

// Anti-abus : une même adresse ne peut pas s'inscrire à un nombre illimité de
// variantes.
const MAX_ALERTS_PER_EMAIL = 20;

@Injectable()
export class RestockAlertService {
  constructor(private readonly prisma: PrismaService) {}

  async subscribe(variantId: string, email: string): Promise<{ ok: true }> {
    const variant = await this.prisma.productVariant.findUnique({
      where: { id: variantId },
      select: { stock: true },
    });
    if (!variant) {
      throw new NotFoundException('Produit introuvable.');
    }
    if (variant.stock > 0) {
      // Déjà disponible : rien à surveiller. Pas une erreur pour le client.
      return { ok: true };
    }
    const count = await this.prisma.restockAlert.count({
      where: { email },
    });
    if (count >= MAX_ALERTS_PER_EMAIL) {
      throw new BadRequestException(
        'Trop de produits suivis avec cette adresse. Contactez-nous.',
      );
    }
    // Idempotent : une même adresse peut renvoyer la demande sans erreur.
    await this.prisma.restockAlert.upsert({
      where: { variantId_email: { variantId, email } },
      create: { variantId, email },
      update: {},
    });
    return { ok: true };
  }
}
