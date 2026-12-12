import { ConflictException, Injectable } from '@nestjs/common';
import { Actor, writeAudit } from '../common/audit.js';
import { Prisma, type ShopSettings } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { HERO_DEFAULTS } from './home-config.js';
import type { UpdateSettingsDto } from './settings.dto.js';

const ID = 'shop';
const STALE =
  'Les réglages ont été modifiés par quelqu’un d’autre. Rechargez la page.';

const money = (value: Prisma.Decimal | null) =>
  value === null ? null : value.toFixed(3);

export interface AdminSettings {
  name: string;
  phone: string | null;
  address: string | null;
  hours: string | null;
  deliveryTimes: string | null;
  returnsPolicy: string | null;
  about: string | null;
  defaultFee: string | null;
  freeAbove: string | null;
  feePerGovernorate: Record<string, string>;
  emailOrderReceived: boolean;
  emailOrderShipped: boolean;
  emailOrderCancelled: boolean;
  adminAlertEmail: string | null;
  maxOrderAmount: string | null;
  legalName: string | null;
  taxId: string | null;
  tradeRegister: string | null;
  legalEmail: string | null;
  publisherName: string | null;
  hostName: string | null;
  hostAddress: string | null;
  hostPhone: string | null;
  returnDelay: string | null;
  jurisdiction: string | null;
  retentionOrders: string | null;
  retentionAccounts: string | null;
  retentionReviews: string | null;
  cgvText: string | null;
  mentionsText: string | null;
  privacyText: string | null;
  cookiesText: string | null;
  heroTitle: string | null;
  heroSlogan: string | null;
  heroText: string | null;
  heroCtaLabel: string | null;
  heroCtaHref: string | null;
  socialFacebook: string | null;
  socialInstagram: string | null;
  socialTiktok: string | null;
  updatedAt: Date;
}

const governorateFees = (row: ShopSettings): Record<string, string> =>
  row.feePerGovernorate &&
  typeof row.feePerGovernorate === 'object' &&
  !Array.isArray(row.feePerGovernorate)
    ? (row.feePerGovernorate as Record<string, string>)
    : {};

function adminView(row: ShopSettings): AdminSettings {
  return {
    name: row.name,
    phone: row.phone,
    address: row.address,
    hours: row.hours,
    deliveryTimes: row.deliveryTimes,
    returnsPolicy: row.returnsPolicy,
    about: row.about,
    defaultFee: money(row.defaultFee),
    freeAbove: money(row.freeAbove),
    feePerGovernorate: governorateFees(row),
    emailOrderReceived: row.emailOrderReceived,
    emailOrderShipped: row.emailOrderShipped,
    emailOrderCancelled: row.emailOrderCancelled,
    adminAlertEmail: row.adminAlertEmail,
    maxOrderAmount: money(row.maxOrderAmount),
    legalName: row.legalName,
    taxId: row.taxId,
    tradeRegister: row.tradeRegister,
    legalEmail: row.legalEmail,
    publisherName: row.publisherName,
    hostName: row.hostName,
    hostAddress: row.hostAddress,
    hostPhone: row.hostPhone,
    returnDelay: row.returnDelay,
    jurisdiction: row.jurisdiction,
    retentionOrders: row.retentionOrders,
    retentionAccounts: row.retentionAccounts,
    retentionReviews: row.retentionReviews,
    cgvText: row.cgvText,
    mentionsText: row.mentionsText,
    privacyText: row.privacyText,
    cookiesText: row.cookiesText,
    heroTitle: row.heroTitle,
    heroSlogan: row.heroSlogan,
    heroText: row.heroText,
    heroCtaLabel: row.heroCtaLabel,
    heroCtaHref: row.heroCtaHref,
    socialFacebook: row.socialFacebook,
    socialInstagram: row.socialInstagram,
    socialTiktok: row.socialTiktok,
    updatedAt: row.updatedAt,
  };
}

/** Ce que la boutique a le droit de lire : rien sur les e-mails ni l'équipe. */
export function publicView(row: ShopSettings) {
  return {
    name: row.name,
    phone: row.phone,
    address: row.address,
    hours: row.hours,
    deliveryTimes: row.deliveryTimes,
    returnsPolicy: row.returnsPolicy,
    about: row.about,
    // Bannière de l'accueil : la valeur saisie, sinon celle par défaut.
    banner: {
      title: row.heroTitle ?? HERO_DEFAULTS.title,
      slogan: row.heroSlogan ?? HERO_DEFAULTS.slogan,
      text: row.heroText ?? HERO_DEFAULTS.text,
      ctaLabel: row.heroCtaLabel ?? HERO_DEFAULTS.ctaLabel,
      ctaHref: row.heroCtaHref ?? HERO_DEFAULTS.ctaHref,
    },
    // Réseaux sociaux : seulement ceux qui sont renseignés.
    social: {
      facebook: row.socialFacebook,
      instagram: row.socialInstagram,
      tiktok: row.socialTiktok,
    },
    shipping: {
      defaultFee: money(row.defaultFee),
      freeAbove: money(row.freeAbove),
      perGovernorate: governorateFees(row),
    },
  };
}

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** La ligne unique, créée avec ses valeurs par défaut au premier besoin. */
  row(): Promise<ShopSettings> {
    return this.prisma.shopSettings.upsert({
      where: { id: ID },
      create: { id: ID },
      update: {},
    });
  }

  async adminGet(): Promise<AdminSettings> {
    return adminView(await this.row());
  }

  async publicGet() {
    return publicView(await this.row());
  }

  async update(dto: UpdateSettingsDto, actor: Actor): Promise<AdminSettings> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const before = await tx.shopSettings.upsert({
        where: { id: ID },
        create: { id: ID },
        update: {},
      });
      if (
        before.updatedAt.toISOString() !== new Date(dto.updatedAt).toISOString()
      ) {
        throw new ConflictException({ message: STALE, code: 'STALE' });
      }
      const after = await tx.shopSettings.update({
        where: { id: ID },
        data: {
          name: dto.name,
          phone: dto.phone ?? null,
          address: dto.address ?? null,
          hours: dto.hours ?? null,
          deliveryTimes: dto.deliveryTimes ?? null,
          returnsPolicy: dto.returnsPolicy ?? null,
          about: dto.about ?? null,
          defaultFee: dto.defaultFee ?? null,
          freeAbove: dto.freeAbove ?? null,
          feePerGovernorate: dto.feePerGovernorate
            ? Object.fromEntries(
                Object.entries(dto.feePerGovernorate).sort(([a], [b]) =>
                  a.localeCompare(b, 'fr'),
                ),
              )
            : Prisma.DbNull,
          emailOrderReceived: dto.emailOrderReceived,
          emailOrderShipped: dto.emailOrderShipped,
          emailOrderCancelled: dto.emailOrderCancelled,
          adminAlertEmail: dto.adminAlertEmail ?? null,
          maxOrderAmount: dto.maxOrderAmount ?? null,
          heroTitle: dto.heroTitle ?? null,
          heroSlogan: dto.heroSlogan ?? null,
          heroText: dto.heroText ?? null,
          heroCtaLabel: dto.heroCtaLabel ?? null,
          heroCtaHref: dto.heroCtaHref ?? null,
          socialFacebook: dto.socialFacebook ?? null,
          socialInstagram: dto.socialInstagram ?? null,
          socialTiktok: dto.socialTiktok ?? null,
          legalName: dto.legalName ?? null,
          taxId: dto.taxId ?? null,
          tradeRegister: dto.tradeRegister ?? null,
          legalEmail: dto.legalEmail ?? null,
          publisherName: dto.publisherName ?? null,
          hostName: dto.hostName ?? null,
          hostAddress: dto.hostAddress ?? null,
          hostPhone: dto.hostPhone ?? null,
          returnDelay: dto.returnDelay ?? null,
          jurisdiction: dto.jurisdiction ?? null,
          retentionOrders: dto.retentionOrders ?? null,
          retentionAccounts: dto.retentionAccounts ?? null,
          retentionReviews: dto.retentionReviews ?? null,
          cgvText: dto.cgvText ?? null,
          mentionsText: dto.mentionsText ?? null,
          privacyText: dto.privacyText ?? null,
          cookiesText: dto.cookiesText ?? null,
        },
      });
      // Le journal garde les réglages publics et les choix, pas l'e-mail de l'équipe.
      const omitLong = <T extends AdminSettings>(view: T) => {
        const {
          adminAlertEmail: _mail,
          cgvText: _a,
          mentionsText: _b,
          privacyText: _c,
          cookiesText: _d,
          ...rest
        } = view;
        return rest;
      };
      const beforeLog = omitLong(adminView(before));
      const afterLog = omitLong(adminView(after));
      await writeAudit(tx, actor, 'settings.update', 'ShopSettings', ID, {
        before: beforeLog,
        after: afterLog,
      });
      return after;
    });
    return adminView(updated);
  }
}
