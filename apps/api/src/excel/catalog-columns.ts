// Les colonnes du catalogue : mêmes titres pour l'export, le modèle et
// l'import. C'est ce qui permet l'aller-retour.
import type { Definition } from '../attributes/attribute-types.js';
import type {
  Availability,
  ProductStatus,
} from '../generated/prisma/client.js';
import type { Column, ColumnFormat } from './cells.js';

export const STATUS_LABELS: Record<ProductStatus, string> = {
  DRAFT: 'Brouillon',
  ACTIVE: 'Publié',
  ARCHIVED: 'Archivé',
};

export const AVAILABILITY_LABELS: Record<Availability, string> = {
  OUT_OF_STOCK: 'Rupture',
  INCOMING: 'En arrivage',
  ON_ORDER: 'Sur commande',
};

export const BOOLEAN_LABELS = { true: 'Oui', false: 'Non' } as const;

/** Entre plusieurs techniques ou plusieurs choix. */
export const SEPARATOR = ';';

export type FieldKey =
  | 'code'
  | 'name'
  | 'subfamily'
  | 'brand'
  | 'techniques'
  | 'shortDescription'
  | 'description'
  | 'status'
  | 'sku'
  | 'ean'
  | 'price'
  | 'compareAtPrice'
  | 'costPrice'
  | 'lowStockThreshold'
  | 'availability'
  | 'stock';

interface Field {
  key: FieldKey;
  header: string;
  level: 'produit' | 'variante';
  format: ColumnFormat;
  /** Rôle, pour la feuille « Lisez-moi ». */
  help: string;
  adminOnly?: boolean;
}

const field = (
  key: FieldKey,
  label: string,
  level: Field['level'],
  format: ColumnFormat,
  help: string,
  adminOnly = false,
): Field => ({
  key,
  header: `${label} (${level}${adminOnly ? ', ADMIN' : ''})`,
  level,
  format,
  help,
  adminOnly,
});

export const FIELDS: Field[] = [
  field(
    'code',
    'Code produit',
    'produit',
    'text',
    'Regroupe les lignes d’un même produit. Un code existant (CAN-0042 : début du nom d’une famille, puis numéro) met ce produit à jour ; un texte libre (NOUVEAU-1) crée un produit.',
  ),
  field('name', 'Nom', 'produit', 'general', '2 à 120 caractères.'),
  field(
    'subfamily',
    'Sous-famille',
    'produit',
    'general',
    'La famille du fichier ou une de ses sous-familles.',
  ),
  field('brand', 'Marque', 'produit', 'general', 'Une marque existante.'),
  field(
    'techniques',
    'Techniques',
    'produit',
    'general',
    'Plusieurs techniques se séparent par « ; ».',
  ),
  field(
    'shortDescription',
    'Description courte',
    'produit',
    'general',
    '300 caractères au maximum, sans HTML.',
  ),
  field(
    'description',
    'Description longue',
    'produit',
    'general',
    '5 000 caractères au maximum. Une ligne vide sépare les paragraphes, un tiret ouvre une liste.',
  ),
  field(
    'status',
    'Statut',
    'produit',
    'general',
    'Brouillon, Publié ou Archivé. Un nouveau produit ne peut pas être « Publié » par import : il n’a pas encore de photo.',
  ),
  field(
    'sku',
    'SKU',
    'variante',
    'text',
    'Retrouve une variante existante. Vide : nouvelle variante, SKU attribué automatiquement.',
  ),
  field('ean', 'Code-barres', 'variante', 'text', 'EAN à 8 ou 13 chiffres.'),
  field(
    'price',
    'Prix de vente',
    'variante',
    'money',
    'En dinars, 3 décimales au maximum, virgule acceptée (189,900).',
  ),
  field(
    'compareAtPrice',
    'Prix barré',
    'variante',
    'money',
    'Ancien prix, plus élevé que le prix de vente.',
  ),
  field(
    'costPrice',
    'Prix d’achat',
    'variante',
    'money',
    'Réservé aux administrateurs.',
    true,
  ),
  field(
    'lowStockThreshold',
    'Seuil d’alerte',
    'variante',
    'general',
    'Entier. 3 par défaut.',
  ),
  field(
    'availability',
    'Disponibilité si rupture',
    'variante',
    'general',
    'Rupture, En arrivage ou Sur commande.',
  ),
  field(
    'stock',
    'Stock',
    'variante',
    'general',
    'Stock initial d’une nouvelle variante. Pour une variante existante, ignoré sauf si « Mettre à jour le stock » est coché.',
  ),
];

export function attributeHeader(definition: Definition): string {
  const level = definition.level === 'VARIANT' ? 'variante' : 'produit';
  const unit = definition.unit ? `, ${definition.unit}` : '';
  return `${definition.label} (${level}${unit})`;
}

/** Titres comparés sans tenir compte de l'apostrophe ni de la casse. */
export const headerKey = (header: string) =>
  header.trim().replaceAll('’', "'").replace(/\s+/g, ' ').toLowerCase();

export function catalogColumns(
  attributes: Definition[],
  admin: boolean,
): { fields: Field[]; columns: Column[] } {
  const fields = FIELDS.filter((entry) => admin || !entry.adminOnly);
  return {
    fields,
    columns: [
      ...fields.map(({ header, format }) => ({ header, format })),
      ...attributes.map((definition) => ({
        header: attributeHeader(definition),
      })),
    ],
  };
}

/** Feuilles cachées : listes déroulantes et identité des feuilles. */
export const LISTS_SHEET = '_listes';
export const META_SHEET = '_la-sirene';
export const README_SHEET = 'Lisez-moi';
export const ERROR_COLUMN = 'Erreur';
