import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthEvents } from './auth-events.js';
import type { ChangePasswordDto, LoginDto } from './auth.dto.js';
import type { AdminProfile, AuthContext, ClientInfo } from './http.js';
import {
  dummyPasswordHash,
  hashPassword,
  passwordError,
  verifyPassword,
} from './password.js';
import { SessionService } from './session.service.js';

export const MAX_FAILURES = 5;
export const LOCK_MINUTES = 15;
const BAD_CREDENTIALS = 'Identifiants invalides';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
    private readonly events: AuthEvents,
  ) {}

  async login(
    { email, password }: LoginDto,
    client: ClientInfo,
  ): Promise<{ token: string; profile: AdminProfile }> {
    const user = await this.prisma.adminUser.findUnique({ where: { email } });
    // E-mail inconnu : mêmes requêtes et même calcul argon2 (id vide), pour que
    // le temps de réponse ne révèle pas l'existence du compte.
    const id = user?.id ?? '';
    const claimed = await this.claimAttempt(id);
    const passwordOk = await verifyPassword(
      user?.passwordHash ?? (await dummyPasswordHash()),
      password,
    );

    if (!user || !claimed || !user.isActive || !passwordOk) {
      const reason = !user
        ? 'UNKNOWN_EMAIL'
        : !claimed
          ? 'LOCKED'
          : !user.isActive
            ? 'INACTIVE'
            : 'BAD_PASSWORD';
      await this.lockIfNeeded(id, client);
      await this.logAttempt(email, user?.id, false, reason, client);
      throw new UnauthorizedException(BAD_CREDENTIALS);
    }

    await this.prisma.adminUser.update({
      where: { id: user.id },
      data: {
        failedLoginCount: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });
    const token = await this.sessions.create(user.id, client);
    await this.logAttempt(email, user.id, true, 'OK', client);
    const { name, role } = user;
    return { token, profile: { id: user.id, name, email, role } };
  }

  async changePassword(
    { sessionId, user }: AuthContext,
    { currentPassword, newPassword, confirmPassword }: ChangePasswordDto,
    client: ClientInfo,
  ) {
    if (newPassword !== confirmPassword) {
      throw new BadRequestException(
        'Les deux mots de passe ne correspondent pas.',
      );
    }
    const error = passwordError(newPassword);
    if (error) {
      throw new BadRequestException(error);
    }
    // Les erreurs sur le mot de passe actuel comptent pour le blocage : une
    // session volée ne permet pas de le deviner.
    const claimed = await this.claimAttempt(user.id);
    const { passwordHash } = await this.prisma.adminUser.findUniqueOrThrow({
      where: { id: user.id },
      select: { passwordHash: true },
    });
    if (!claimed || !(await verifyPassword(passwordHash, currentPassword))) {
      await this.lockIfNeeded(user.id, client);
      throw new BadRequestException('Mot de passe actuel incorrect');
    }
    // Après la vérification : cela ne renseigne que le titulaire du compte.
    if (newPassword === currentPassword) {
      throw new BadRequestException(
        'Le nouveau mot de passe doit être différent de l’actuel.',
      );
    }

    const newHash = await hashPassword(newPassword);
    const [, revoked] = await this.prisma.$transaction([
      this.prisma.adminUser.update({
        where: { id: user.id },
        data: {
          passwordHash: newHash,
          failedLoginCount: 0,
          lockedUntil: null,
        },
      }),
      this.prisma.adminSession.updateMany({
        where: {
          adminUserId: user.id,
          id: { not: sessionId },
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      }),
      this.prisma.auditLog.create({
        data: this.audit(user.id, 'PASSWORD_CHANGED', client),
      }),
    ]);
    await this.events.emitPasswordChanged({
      userId: user.id,
      email: user.email,
      name: user.name,
      at: new Date(),
      revokedSessions: revoked.count,
    });
  }

  async logoutAll({ user }: AuthContext, client: ClientInfo) {
    await this.prisma.$transaction([
      this.prisma.adminSession.updateMany({
        where: { adminUserId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.prisma.auditLog.create({
        data: this.audit(user.id, 'LOGOUT_ALL', client),
      }),
    ]);
  }

  // La tentative est comptée AVANT la vérification : des requêtes simultanées
  // ne peuvent pas dépasser le nombre d'essais autorisé.
  private async claimAttempt(id: string): Promise<boolean> {
    const { count } = await this.prisma.adminUser.updateMany({
      where: {
        id,
        failedLoginCount: { lt: MAX_FAILURES },
        OR: [{ lockedUntil: null }, { lockedUntil: { lte: new Date() } }],
      },
      data: { failedLoginCount: { increment: 1 } },
    });
    return count === 1;
  }

  /** Après un échec : bloque le compte au cinquième. */
  private async lockIfNeeded(id: string, client: ClientInfo) {
    const { count } = await this.prisma.adminUser.updateMany({
      where: { id, failedLoginCount: { gte: MAX_FAILURES } },
      data: {
        failedLoginCount: 0,
        lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000),
      },
    });
    if (count === 1) {
      await this.prisma.auditLog.create({
        data: this.audit(id, 'ACCOUNT_LOCKED', client),
      });
    }
  }

  // Jamais de mot de passe ni de jeton dans les journaux.
  private async logAttempt(
    email: string,
    adminUserId: string | undefined,
    success: boolean,
    reason: string,
    client: ClientInfo,
  ) {
    await this.prisma.loginLog.create({
      data: { email, adminUserId, success, reason, ...client },
    });
  }

  private audit(adminUserId: string, action: string, client: ClientInfo) {
    return {
      actorId: adminUserId,
      action,
      entity: 'AdminUser',
      entityId: adminUserId,
      ...client,
    };
  }
}
