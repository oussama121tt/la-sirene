// Sessions client, même principe que SessionService (admin) : seul le
// SHA-256 du jeton est conservé. Durée volontairement plus longue que les
// sessions admin : redemander un code par SMS à chaque visite coûterait de
// l'argent et gênerait un client, pour un risque très inférieur à une
// session d'administration.
import { Injectable } from '@nestjs/common';
import { randomToken, sha256 } from '../auth/crypto.js';
import type { ClientInfo, CustomerAuthContext } from '../auth/http.js';
import { PrismaService } from '../prisma/prisma.service.js';

const MAX_AGE_SECONDS = 30 * 24 * 60 * 60;
const IDLE_MS = 14 * 24 * 60 * 60_000;

@Injectable()
export class CustomerSessionService {
  readonly maxAgeSeconds = MAX_AGE_SECONDS;
  private readonly idleMs = IDLE_MS;

  constructor(private readonly prisma: PrismaService) {}

  async create(customerId: string, client: ClientInfo): Promise<string> {
    const token = randomToken();
    const now = new Date();
    await this.prisma.customerSession.create({
      data: {
        customerId,
        tokenHash: sha256(token),
        createdAt: now,
        lastSeenAt: now,
        expiresAt: new Date(now.getTime() + this.maxAgeSeconds * 1000),
        ...client,
      },
    });
    return token;
  }

  async authenticate(token: string): Promise<CustomerAuthContext | null> {
    const session = await this.prisma.customerSession.findUnique({
      where: { tokenHash: sha256(token) },
      include: {
        customer: {
          select: { id: true, fullName: true, phone: true, email: true },
        },
      },
    });
    const now = new Date();
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= now ||
      now.getTime() - session.lastSeenAt.getTime() > this.idleMs
    ) {
      return null;
    }
    await this.prisma.customerSession.update({
      where: { id: session.id },
      data: { lastSeenAt: now },
    });
    return { sessionId: session.id, customer: session.customer };
  }

  async revoke(sessionId: string): Promise<void> {
    await this.prisma.customerSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Révoque toutes les sessions d'un client (mot de passe changé ou oublié). */
  async revokeAll(customerId: string, exceptSessionId?: string): Promise<void> {
    await this.prisma.customerSession.updateMany({
      where: {
        customerId,
        revokedAt: null,
        ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
      },
      data: { revokedAt: new Date() },
    });
  }
}
