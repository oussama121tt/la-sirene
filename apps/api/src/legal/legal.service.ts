import { Injectable } from '@nestjs/common';
import type { ShopSettings } from '../generated/prisma/client.js';
import { SettingsService } from '../settings/settings.service.js';
import { DEFAULT_TEXTS } from './default-texts.js';
import { renderLegal, type Fields, type LegalPage } from './render.js';

export const LEGAL_PAGES = [
  'cgv',
  'mentions-legales',
  'confidentialite',
  'cookies',
] as const;
export type LegalSlug = (typeof LEGAL_PAGES)[number];

const OVERRIDE: Record<LegalSlug, keyof ShopSettings> = {
  cgv: 'cgvText',
  'mentions-legales': 'mentionsText',
  confidentialite: 'privacyText',
  cookies: 'cookiesText',
};

/** +21620123456 → +216 20 123 456 */
const phone = (value: string | null) =>
  value?.replace(/^(\+216)(\d{2})(\d{3})(\d{3})$/, '$1 $2 $3 $4') ?? null;

export function legalFields(row: ShopSettings): Fields {
  return {
    'Raison sociale': row.legalName,
    'Matricule fiscal': row.taxId,
    'Registre de commerce': row.tradeRegister,
    Adresse: row.address,
    Téléphone: phone(row.phone),
    'E-mail': row.legalEmail,
    'Responsable de la publication': row.publisherName,
    'Hébergeur du site': row.hostName,
    "Adresse de l'hébergeur": row.hostAddress,
    "Téléphone de l'hébergeur": row.hostPhone,
    'Délai de retour': row.returnDelay,
    'Tribunal compétent': row.jurisdiction,
    'Durée commandes': row.retentionOrders,
    'Durée comptes': row.retentionAccounts,
    'Durée avis': row.retentionReviews,
  };
}

@Injectable()
export class LegalService {
  constructor(private readonly settings: SettingsService) {}

  async page(slug: LegalSlug): Promise<LegalPage> {
    const row = await this.settings.row();
    const custom = row[OVERRIDE[slug]] as string | null;
    return renderLegal(
      custom?.trim() ? custom : DEFAULT_TEXTS[slug],
      legalFields(row),
    );
  }
}
