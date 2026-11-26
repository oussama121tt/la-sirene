// Sessions côté serveur. Seul le SHA-256 du jeton est stocké.
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Env } from '../config/env.validation.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { randomToken, sha256 } from './crypto.js';
import type { AuthContext, ClientInfo } from './http.js';

@Injectable()
export class SessionService {
  /** Durée maximale d'une session, en secondes. */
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

  /** Crée une session et renvoie le jeton, qui n'est conservé nulle part. */
  async create(adminUserId: string, client: ClientInfo): Promise<string> {
    const token = randomToken();
    const now = new Date();
    await this.prisma.adminSession.create({
      data: {
        adminUserId,
        tokenHash: sha256(token),
        createdAt: now,
        lastSeenAt: now,
        expiresAt: new Date(now.getTime() + this.maxAgeSeconds * 1000),
        ...client,
      },
    });
    return token;
  }

  async authenticate(token: string): Promise<AuthContext | null> {
    const session = await this.prisma.adminSession.findUnique({
      where: { tokenHash: sha256(token) },
      include: {
        adminUser: {
          // Liste blanche : le haché du mot de passe ne sort pas de la base.
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            isActive: true,
          },
        },
      },
    });
    const now = new Date();
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= now ||
      now.getTime() - session.lastSeenAt.getTime() > this.idleMs ||
      !session.adminUser.isActive
    ) {
      return null;
    }
    await this.prisma.adminSession.update({
      where: { id: session.id },
      data: { lastSeenAt: now },
    });
    const { id, name, email, role } = session.adminUser;
    return { sessionId: session.id, user: { id, name, email, role } };
  }

  async revoke(sessionId: string): Promise<void> {
    await this.prisma.adminSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
