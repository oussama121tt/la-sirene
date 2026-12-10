// Sessions client, même principe que SessionService (admin) : seul le
// SHA-256 du jeton est conservé.
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomToken, sha256 } from '../auth/crypto.js';
import type { ClientInfo, CustomerAuthContext } from '../auth/http.js';
import { Env } from '../config/env.validation.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class CustomerSessionService {
  readonly maxAgeSeconds: number;
  private readonly idleMs: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.maxAgeSeconds =
      config.get('SESSION_MAX_AGE_MINUTES', { infer: true }) * 60;
    this.idleMs = config.get('SESSION_IDLE_MINUTES', { infer: true }) * 60_000;
  }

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
}
