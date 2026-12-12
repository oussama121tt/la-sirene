import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { assertHuman } from '../common/anti-spam.js';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { sha256 } from '../auth/crypto.js';
import {
  dummyPasswordHash,
  hashPassword,
  passwordError,
  verifyPassword,
} from '../auth/password.js';
import type { ClientInfo, CustomerProfile } from '../auth/http.js';
import { EmailService } from '../email/email.service.js';
import { EmailCodeService } from './email-code.service.js';
import { CustomerSessionService } from './customer-session.service.js';
import type {
  ChangeCustomerPasswordDto,
  ConfirmEmailChangeDto,
  CustomerLoginDto,
  DeleteAccountDto,
  ForgotPasswordDto,
  RegisterDto,
  RequestEmailChangeDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './account.dto.js';

export const MAX_FAILURES = 5;
export const LOCK_MINUTES = 15;
export const RESET_TOKEN_TTL_MINUTES = 30;
const BAD_CREDENTIALS = 'E-mail ou mot de passe incorrect';

const toProfile = (customer: {
  id: string;
  fullName: string;
  phone: string | null;
  email: string;
}): CustomerProfile => customer;

@Injectable()
export class CustomerAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: CustomerSessionService,
    private readonly codes: EmailCodeService,
    private readonly email: EmailService,
  ) {}

  /**
   * Toujours la même réponse, que l'adresse existe déjà ou non (contre
   * l'énumération de comptes). Si elle existe, un e-mail prévient le
   * titulaire au lieu de créer un deuxième compte.
   */
  async register(dto: RegisterDto, loginUrl: string): Promise<void> {
    assertHuman(dto, 3000, 'Inscription invalide.');
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException(
        'Les deux mots de passe ne correspondent pas.',
      );
    }
    const error = passwordError(dto.password);
    if (error) {
      throw new BadRequestException(error);
    }

    const existing = await this.prisma.customer.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });
    if (existing) {
      await this.email.send('compte-deja-existant', dto.email, { loginUrl });
      return;
    }

    const passwordHash = await hashPassword(dto.password);
    await this.prisma.customer.create({
      data: {
        email: dto.email,
        fullName: dto.fullName,
        phone: dto.phone,
        passwordHash,
      },
    });
    await this.sendVerificationCode(dto.email);
  }

  async sendVerificationCode(email: string): Promise<void> {
    const outcome = await this.codes.issue(email, 'SIGNUP');
    if ('code' in outcome) {
      await this.email.send('compte-code-confirmation', email, {
        code: outcome.code,
      });
    }
    // « limited » : un envoi récent existe déjà, rien de plus à faire — même
    // réponse côté contrôleur, pour ne pas révéler l'existence du compte.
  }

  /**
   * Active le compte puis rattache les commandes passées en invité avec
   * cette adresse — jamais par téléphone, facultatif et non vérifié.
   */
  async verifyEmail(dto: VerifyEmailDto): Promise<void> {
    const ok = await this.codes.verify(dto.email, 'SIGNUP', dto.code);
    if (!ok) {
      throw new BadRequestException('Code incorrect ou expiré.');
    }
    const customer = await this.prisma.customer.update({
      where: { email: dto.email },
      data: { emailVerifiedAt: new Date() },
      select: { id: true },
    });
    await this.prisma.order.updateMany({
      where: { email: dto.email, customerId: null },
      data: { customerId: customer.id },
    });
  }

  async login(
    dto: CustomerLoginDto,
    client: ClientInfo,
  ): Promise<{ token: string; profile: CustomerProfile }> {
    const customer = await this.prisma.customer.findUnique({
      where: { email: dto.email },
    });
    // Adresse inconnue : même requête et même calcul argon2 (haché fictif),
    // pour que le temps de réponse ne révèle pas l'existence du compte.
    const id = customer?.id ?? '';
    const claimed = await this.claimAttempt(id);
    const passwordOk = await verifyPassword(
      customer?.passwordHash ?? (await dummyPasswordHash()),
      dto.password,
    );

    if (
      !customer ||
      !claimed ||
      !customer.emailVerifiedAt ||
      !passwordOk
    ) {
      await this.lockIfNeeded(id);
      throw new UnauthorizedException(BAD_CREDENTIALS);
    }

    await this.prisma.customer.update({
      where: { id: customer.id },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
    const token = await this.sessions.create(customer.id, client);
    const { fullName, phone, email: customerEmail } = customer;
    return { token, profile: toProfile({ id, fullName, phone, email: customerEmail }) };
  }

  async forgotPassword(dto: ForgotPasswordDto, resetUrlBase: string): Promise<void> {
    const customer = await this.prisma.customer.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });
    // Même réponse que l'adresse existe ou non : rien n'est renvoyé ici,
    // l'appelant (contrôleur) répond toujours de la même façon.
    if (!customer) {
      return;
    }
    const token = randomBytes(32).toString('hex');
    await this.prisma.passwordResetToken.create({
      data: {
        customerId: customer.id,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60_000),
      },
    });
    await this.email.send('compte-mot-de-passe-oublie', dto.email, {
      resetUrl: `${resetUrlBase}${encodeURIComponent(token)}`,
    });
  }

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException(
        'Les deux mots de passe ne correspondent pas.',
      );
    }
    const error = passwordError(dto.password);
    if (error) {
      throw new BadRequestException(error);
    }
    const row = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: sha256(dto.token) },
      include: { customer: { select: { id: true, email: true } } },
    });
    if (!row || row.consumedAt || row.expiresAt <= new Date()) {
      throw new BadRequestException('Lien invalide ou expiré.');
    }
    const passwordHash = await hashPassword(dto.password);
    await this.prisma.$transaction([
      this.prisma.passwordResetToken.update({
        where: { id: row.id },
        data: { consumedAt: new Date() },
      }),
      this.prisma.customer.update({
        where: { id: row.customerId },
        data: { passwordHash, failedLoginCount: 0, lockedUntil: null },
      }),
      this.prisma.customerSession.updateMany({
        where: { customerId: row.customerId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    await this.email.send('compte-mot-de-passe-change', row.customer.email, {});
  }

  async changePassword(
    customerId: string,
    sessionId: string,
    dto: ChangeCustomerPasswordDto,
  ): Promise<void> {
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException(
        'Les deux mots de passe ne correspondent pas.',
      );
    }
    const error = passwordError(dto.newPassword);
    if (error) {
      throw new BadRequestException(error);
    }
    const claimed = await this.claimAttempt(customerId);
    const { passwordHash } = await this.prisma.customer.findUniqueOrThrow({
      where: { id: customerId },
      select: { passwordHash: true },
    });
    if (!claimed || !(await verifyPassword(passwordHash, dto.currentPassword))) {
      await this.lockIfNeeded(customerId);
      throw new BadRequestException('Mot de passe actuel incorrect.');
    }
    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException(
        'Le nouveau mot de passe doit être différent de l’actuel.',
      );
    }
    const newHash = await hashPassword(dto.newPassword);
    await this.prisma.$transaction([
      this.prisma.customer.update({
        where: { id: customerId },
        data: { passwordHash: newHash, failedLoginCount: 0, lockedUntil: null },
      }),
      this.prisma.customerSession.updateMany({
        where: { customerId, id: { not: sessionId }, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  async requestEmailChange(
    customerId: string,
    dto: RequestEmailChangeDto,
  ): Promise<void> {
    const customer = await this.prisma.customer.findUniqueOrThrow({
      where: { id: customerId },
    });
    if (!(await verifyPassword(customer.passwordHash, dto.currentPassword))) {
      throw new BadRequestException('Mot de passe incorrect.');
    }
    const taken = await this.prisma.customer.findUnique({
      where: { email: dto.newEmail },
      select: { id: true },
    });
    if (taken) {
      throw new ConflictException('Cet e-mail est déjà utilisé.');
    }
    const outcome = await this.codes.issue(
      dto.newEmail,
      'EMAIL_CHANGE',
      customerId,
    );
    if ('code' in outcome) {
      await this.email.send('compte-changement-email', dto.newEmail, {
        code: outcome.code,
      });
    }
  }

  async confirmEmailChange(
    customerId: string,
    dto: ConfirmEmailChangeDto,
  ): Promise<CustomerProfile> {
    const row = await this.prisma.emailCode.findFirst({
      where: { customerId, purpose: 'EMAIL_CHANGE', consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!row) {
      throw new BadRequestException('Aucune demande en cours.');
    }
    const ok = await this.codes.verify(row.email, 'EMAIL_CHANGE', dto.code);
    if (!ok) {
      throw new BadRequestException('Code incorrect ou expiré.');
    }
    const taken = await this.prisma.customer.findUnique({
      where: { email: row.email },
      select: { id: true },
    });
    if (taken) {
      throw new ConflictException('Cet e-mail est déjà utilisé.');
    }
    return this.prisma.customer.update({
      where: { id: customerId },
      data: { email: row.email },
      select: { id: true, fullName: true, phone: true, email: true },
    });
  }

  /** Anonymise les commandes conservées, puis supprime le compte. */
  async deleteAccount(customerId: string, dto: DeleteAccountDto): Promise<void> {
    const customer = await this.prisma.customer.findUniqueOrThrow({
      where: { id: customerId },
    });
    if (!(await verifyPassword(customer.passwordHash, dto.password))) {
      throw new BadRequestException('Mot de passe incorrect.');
    }
    await this.prisma.$transaction([
      this.prisma.order.updateMany({
        where: { customerId },
        data: {
          customerId: null,
          fullName: 'Client supprimé',
          phone: '00000000',
          email: null,
        },
      }),
      this.prisma.customer.delete({ where: { id: customerId } }),
    ]);
  }

  // La tentative est comptée AVANT la vérification : des requêtes
  // simultanées ne peuvent pas dépasser le nombre d'essais autorisé.
  private async claimAttempt(id: string): Promise<boolean> {
    const { count } = await this.prisma.customer.updateMany({
      where: {
        id,
        failedLoginCount: { lt: MAX_FAILURES },
        OR: [{ lockedUntil: null }, { lockedUntil: { lte: new Date() } }],
      },
      data: { failedLoginCount: { increment: 1 } },
    });
    return count === 1;
  }

  private async lockIfNeeded(id: string): Promise<void> {
    await this.prisma.customer.updateMany({
      where: { id, failedLoginCount: { gte: MAX_FAILURES } },
      data: {
        failedLoginCount: 0,
        lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000),
      },
    });
  }
}
