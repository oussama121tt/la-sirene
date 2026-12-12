import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { assertHuman, hasLink } from '../common/anti-spam.js';
import { EmailService, hashAddress } from '../email/email.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';
import type { CreateContactDto } from './contact.dto.js';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
export const PER_IP_PER_HOUR = 5;
export const PER_CONTACT_PER_DAY = 3;
export const PER_DAY = 50;
const TOO_MANY =
  'Vous avez envoyé trop de messages. Réessayez plus tard ou appelez-nous.';

@Injectable()
export class ContactService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly settings: SettingsService,
  ) {}

  async send(dto: CreateContactDto, ip: string | undefined): Promise<void> {
    // Même réponse pour toutes les règles anti-robot : on n'aide pas à les contourner.
    assertHuman(dto, 3000, 'Message invalide.');
    if (hasLink(dto.message) || hasLink(dto.name)) {
      throw new BadRequestException({
        message: 'Les liens ne sont pas acceptés dans le message.',
        errors: {
          message: ['Les liens ne sont pas acceptés dans le message.'],
        },
      });
    }

    const now = Date.now();
    const ipHash = ip ? hashAddress(ip) : null;
    const contactHash = hashAddress(dto.contact);
    const [byIp, byContact, today] = await Promise.all([
      ipHash
        ? this.prisma.contactMessage.count({
            where: { ipHash, createdAt: { gte: new Date(now - HOUR_MS) } },
          })
        : 0,
      this.prisma.contactMessage.count({
        where: { contactHash, createdAt: { gte: new Date(now - DAY_MS) } },
      }),
      this.prisma.contactMessage.count({
        where: { createdAt: { gte: new Date(now - DAY_MS) } },
      }),
    ]);
    if (
      byIp >= PER_IP_PER_HOUR ||
      byContact >= PER_CONTACT_PER_DAY ||
      today >= PER_DAY
    ) {
      throw new HttpException(TOO_MANY, HttpStatus.TOO_MANY_REQUESTS);
    }

    await this.prisma.contactMessage.create({
      data: {
        name: dto.name,
        contact: dto.contact,
        contactHash,
        message: dto.message,
        ipHash,
      },
    });

    // À l'adresse de la boutique (réglages) ; le message reste en base même si
    // l'envoi est limité ou qu'aucune adresse n'est renseignée.
    const row = await this.settings.row();
    const to = row.legalEmail ?? row.adminAlertEmail;
    const sent = to
      ? await this.email.send('message-contact', to, {
          name: dto.name,
          contact: dto.contact,
          message: dto.message,
        })
      : null;
    // Rien n'est parti (aucune adresse, plafond d'envoi) : on ne dit pas
    // « envoyé » à une personne que personne ne lira.
    if (sent?.status !== 'QUEUED') {
      throw new HttpException(
        'Votre message n’a pas pu être transmis. Appelez-nous, ou réessayez plus tard.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }
}
