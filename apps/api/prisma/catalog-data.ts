// Marques et caractéristiques de départ de la boutique.
import type {
  AttributeLevel,
  AttributeType,
} from '../src/generated/prisma/client.js';

export const BRANDS = [
  'Shimano',
  'Daiwa',
  'Penn',
  'Okuma',
  'Ryobi',
  'Rapala',
  'Mustad',
  'Sufix',
  'Cressi',
  'Mares',
  'Seac',
  'Omer',
];

export interface SeedAttribute {
  label: string;
  type: AttributeType;
  level: AttributeLevel;
  unit?: string;
  decimals?: number;
  options?: string[];
  filterable?: boolean;
}

const sizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

const number = (
  label: string,
  level: AttributeLevel,
  extra: Partial<SeedAttribute> = {},
): SeedAttribute => ({ label, type: 'NUMBER', level, ...extra });
const text = (
  label: string,
  level: AttributeLevel,
  extra: Partial<SeedAttribute> = {},
): SeedAttribute => ({ label, type: 'TEXT', level, ...extra });
const select = (
  label: string,
  options: string[],
  level: AttributeLevel = 'PRODUCT',
  filterable = true,
): SeedAttribute => ({
  label,
  type: 'SELECT',
  level,
  options,
  filterable,
});

const filterable = true;

/** Familles sans autre déclinaison : de quoi distinguer deux variantes. */
const variants = [
  text('Couleur', 'VARIANT', { filterable: true }),
  text('Modèle', 'VARIANT', { filterable: true }),
];

/** Par slug de famille, dans l'ordre d'affichage. */
export const FAMILY_ATTRIBUTES: Record<string, SeedAttribute[]> = {
  cannes: [
    number('Longueur', 'VARIANT', { unit: 'm', decimals: 2, filterable }),
    number('Poids de lancer minimum', 'VARIANT', { unit: 'g' }),
    number('Poids de lancer maximum', 'VARIANT', { unit: 'g', filterable }),
    number("Nombre d'éléments", 'PRODUCT'),
    select("Type d'assemblage", ['Emboîtement', 'Télescopique']),
    select('Matériau', ['Carbone', 'Composite', 'Fibre de verre']),
    number('Poids', 'VARIANT', { unit: 'g' }),
  ],
  moulinets: [
    number('Taille', 'VARIANT', { filterable }),
    text('Rapport de récupération', 'VARIANT'),
    number('Nombre de roulements', 'PRODUCT'),
    number('Frein maximum', 'VARIANT', { unit: 'kg', decimals: 1 }),
    text('Capacité de fil', 'VARIANT'),
    number('Poids', 'VARIANT', { unit: 'g' }),
  ],
  'fils-et-tresses': [
    select('Type', ['Nylon', 'Fluorocarbone', 'Tresse']),
    number('Diamètre', 'VARIANT', { unit: 'mm', decimals: 3, filterable }),
    number('Résistance', 'VARIANT', { unit: 'kg', decimals: 1 }),
    number('Longueur de la bobine', 'VARIANT', { unit: 'm' }),
    text('Couleur', 'PRODUCT'),
  ],
  leurres: [
    select('Type', [
      'Poisson nageur',
      'Leurre souple',
      'Cuiller',
      'Jig',
      'Popper',
      'Stickbait',
      'Turlutte',
    ]),
    select('Nage', ['Flottant', 'Coulant', 'Suspending']),
    number('Longueur', 'VARIANT', { unit: 'mm' }),
    number('Poids', 'VARIANT', { unit: 'g', decimals: 1, filterable }),
    text('Couleur', 'VARIANT'),
  ],
  'hamecons-et-montages': [
    text('Taille', 'VARIANT', { filterable }),
    select('Type', ['Simple', 'Triple', 'Montage monté']),
  ],
  'plombs-et-accessoires-de-montage': [
    number('Poids', 'VARIANT', { unit: 'g', filterable }),
    text('Forme', 'PRODUCT'),
  ],
  'fusils-de-chasse-sous-marine': [
    select('Type', ['Arbalète', 'Pneumatique']),
    number('Longueur', 'VARIANT', { unit: 'cm', filterable }),
  ],
  'combinaisons-et-neoprene': [
    number('Épaisseur', 'VARIANT', { unit: 'mm', decimals: 1, filterable }),
    select('Taille', sizes, 'VARIANT'),
  ],
  'palmes-masques-et-tubas': [
    text('Pointure ou taille', 'VARIANT', { filterable }),
  ],
  accessoires: variants,
  'bagagerie-et-rangement': variants,
  'camping-et-loisirs': variants,
  'vetements-et-chaussures': [
    select('Taille', sizes, 'VARIANT'),
    number('Pointure', 'VARIANT', { filterable }),
  ],
};
