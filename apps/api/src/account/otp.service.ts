// Code à usage unique envoyé par SMS : 6 chiffres, valable 5 minutes, 5
// essais au plus, un envoi au plus toutes les 60 secondes et 5 par heure et
// par numéro (contre l'envoi massif, qui coûte de l'argent).
import { randomBytes, randomInt } from 'node:crypto';
import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hashLowEntropy, safeEqualLowEntropy } from '../auth/crypto.js';
import { Env } from '../config/env.validation.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SmsService } from './sms.service.js';

const CODE_TTL_MS = 5 * 60_000;
const RESEND_COOLDOWN_MS = 60_000;
const MAX_ATTEMPTS = 5;
const MAX_STARTS_PER_HOUR = 5;
/** Code fixe, en test seulement — jamais de SMS réel dans ce milieu. */
const TEST_CODE = '123456';

function tooManyRequests(message: string): never {
  throw new HttpException(
    { message, code: 'TROP_DE_DEMANDES' },
    HttpStatus.TOO_MANY_REQUESTS,
  );
}

function badCode(message: string): never {
  throw new HttpException({ message, code: 'CODE_INVALIDE' }, HttpStatus.BAD_REQUEST);
}

/** « sel:condensé » dans codeHash : pas de colonne dédiée pour un sel public. */
function hashCode(code: string): string {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${hashLowEntropy(code, salt)}`;
}

function matchesCode(code: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  return salt !== undefined && hash !== undefined && safeEqualLowEntropy(code, salt, hash);
}

@Injectable()
export class OtpService {
  private readonly isTest: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly sms: SmsService,
    config: ConfigService<Env, true>,
  ) {
    this.isTest = config.get('NODE_ENV', { infer: true }) === 'test';
  }

  async start(phone: string): Promise<void> {
    const since = new Date(Date.now() - RESEND_COOLDOWN_MS);
    const hourAgo = new Date(Date.now() - 60 * 60_000);
    const [recent, hourly] = await Promise.all([
      this.prisma.otpCode.count({ where: { phone, createdAt: { gte: since } } }),
      this.prisma.otpCode.count({ where: { phone, createdAt: { gte: hourAgo } } }),
    ]);
    if (recent > 0) {
      tooManyRequests('Attendez un peu avant de redemander un code.');
    }
    if (hourly >= MAX_STARTS_PER_HOUR) {
      tooManyRequests('Trop de demandes pour ce numéro, réessayez plus tard.');
    }
    // Les codes précédents, encore valides, ne doivent plus pouvoir servir.
    await this.prisma.otpCode.updateMany({
      where: { phone, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    const code = this.isTest
      ? TEST_CODE
      : String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.prisma.otpCode.create({
      data: {
        phone,
        codeHash: hashCode(code),
        expiresAt: new Date(Date.now() + CODE_TTL_MS),
      },
    });
    await this.sms.send(phone, code);
  }

  /** Renvoie vrai si le code est valide : consomme toujours un essai. */
  async verify(phone: string, code: string): Promise<boolean> {
    const last = await this.prisma.otpCode.findFirst({
      where: { phone, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!last || last.expiresAt <= new Date()) {
      badCode('Demandez un nouveau code.');
    }
    // Incrément atomique : la limite d'essais tient même sous requêtes
    // simultanées (deux onglets, un essai automatisé).
    const { count } = await this.prisma.otpCode.updateMany({
      where: { id: last.id, consumedAt: null, attempts: { lt: MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    if (count === 0) {
      badCode('Trop d’essais, demandez un nouveau code.');
    }
    const ok = matchesCode(code, last.codeHash);
    if (ok) {
      await this.prisma.otpCode.update({
        where: { id: last.id },
        data: { consumedAt: new Date() },
      });
    } else {
      badCode('Code incorrect ou expiré.');
    }
    return true;
  }
}
