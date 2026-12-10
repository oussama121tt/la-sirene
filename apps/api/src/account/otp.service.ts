// Code à usage unique envoyé par SMS : 6 chiffres, valable 5 minutes, 5
// essais au plus, un envoi au plus toutes les 60 secondes par numéro.
import { randomInt } from 'node:crypto';
import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { sha256 } from '../auth/crypto.js';
import { Env } from '../config/env.validation.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SmsService } from './sms.service.js';

const CODE_TTL_MS = 5 * 60_000;
const RESEND_COOLDOWN_MS = 60_000;
const MAX_ATTEMPTS = 5;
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
    const last = await this.prisma.otpCode.findFirst({
      where: { phone },
      orderBy: { createdAt: 'desc' },
    });
    if (last && Date.now() - last.createdAt.getTime() < RESEND_COOLDOWN_MS) {
      tooManyRequests('Attendez un peu avant de redemander un code.');
    }
    const code = this.isTest
      ? TEST_CODE
      : String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.prisma.otpCode.create({
      data: {
        phone,
        codeHash: sha256(code),
        expiresAt: new Date(Date.now() + CODE_TTL_MS),
      },
    });
    await this.sms.send(phone, code);
  }

  /** Renvoie vrai si le code est valide : consomme toujours l'essai. */
  async verify(phone: string, code: string): Promise<boolean> {
    const last = await this.prisma.otpCode.findFirst({
      where: { phone, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!last) {
      badCode('Demandez un nouveau code.');
    }
    if (last.expiresAt <= new Date()) {
      badCode('Ce code a expiré, demandez-en un nouveau.');
    }
    if (last.attempts >= MAX_ATTEMPTS) {
      await this.prisma.otpCode.update({
        where: { id: last.id },
        data: { consumedAt: new Date() },
      });
      badCode('Trop d’essais, demandez un nouveau code.');
    }
    const ok = last.codeHash === sha256(code);
    await this.prisma.otpCode.update({
      where: { id: last.id },
      data: ok
        ? { consumedAt: new Date() }
        : { attempts: { increment: 1 } },
    });
    if (!ok) {
      badCode('Code incorrect ou expiré.');
    }
    return true;
  }
}
