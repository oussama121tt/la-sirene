// Code à 6 chiffres envoyé par e-mail (activation du compte, changement
// d'adresse). Haché avec un coût délibérément élevé (scrypt) : un code à 6
// chiffres a un espace de 1 000 000 valeurs, cassable par force brute en
// moins d'une seconde avec un simple SHA-256, même salé.
import { Injectable } from '@nestjs/common';
import { randomBytes, randomInt } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashLowEntropy, safeEqualLowEntropy } from '../auth/crypto.js';
import type { EmailCodePurpose } from '../generated/prisma/client.js';

export const CODE_TTL_MINUTES = 10;
export const MAX_ATTEMPTS = 5;
export const RESEND_COOLDOWN_SECONDS = 60;
export const MAX_SENDS_PER_HOUR = 5;

export type SendOutcome = { code: string } | { limited: true };

@Injectable()
export class EmailCodeService {
  constructor(private readonly prisma: PrismaService) {}

  /** Génère et enregistre un nouveau code ; ne l'envoie pas (appelant). */
  async issue(
    email: string,
    purpose: EmailCodePurpose,
    customerId?: string,
  ): Promise<SendOutcome> {
    const now = Date.now();
    const recent = await this.prisma.emailCode.findFirst({
      where: { email, purpose },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    if (
      recent &&
      now - recent.createdAt.getTime() < RESEND_COOLDOWN_SECONDS * 1000
    ) {
      return { limited: true };
    }
    const sentThisHour = await this.prisma.emailCode.count({
      where: { email, purpose, createdAt: { gte: new Date(now - 3_600_000) } },
    });
    if (sentThisHour >= MAX_SENDS_PER_HOUR) {
      return { limited: true };
    }

    // Un seul code valide à la fois pour cette adresse et cet usage.
    await this.prisma.emailCode.updateMany({
      where: { email, purpose, consumedAt: null },
      data: { consumedAt: new Date() },
    });

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const salt = randomBytes(16).toString('hex');
    await this.prisma.emailCode.create({
      data: {
        email,
        purpose,
        customerId,
        codeHash: `${salt}:${hashLowEntropy(code, salt)}`,
        expiresAt: new Date(now + CODE_TTL_MINUTES * 60_000),
      },
    });
    return { code };
  }

  /**
   * Vérifie le code le plus récent, non consommé, non expiré. Le compteur
   * d'essais est incrémenté de façon atomique (une seule requête) : des
   * tentatives simultanées ne peuvent pas dépasser le plafond.
   */
  async verify(
    email: string,
    purpose: EmailCodePurpose,
    code: string,
  ): Promise<boolean> {
    const row = await this.prisma.emailCode.findFirst({
      where: {
        email,
        purpose,
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!row) {
      return false;
    }
    const { count } = await this.prisma.emailCode.updateMany({
      where: { id: row.id, consumedAt: null, attempts: { lt: MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    if (count === 0) {
      return false;
    }
    const [salt, hash] = row.codeHash.split(':');
    if (!salt || !hash || !safeEqualLowEntropy(code, salt, hash)) {
      return false;
    }
    await this.prisma.emailCode.update({
      where: { id: row.id },
      data: { consumedAt: new Date() },
    });
    return true;
  }
}
