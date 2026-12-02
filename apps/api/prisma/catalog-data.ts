// Marques et caractéristiques du catalogue réel de La Sirène.
import type {
  AttributeLevel,
  AttributeType,
} from '../src/generated/prisma/client.js';

export const BRANDS = ['Akami', 'Sele', 'DTD', 'Alcedo'];

export interface SeedAttribute {
  label: string;
  type: AttributeType;
  level: AttributeLevel;
  unit?: string;
  decimals?: number;
  options?: string[];
  filterable?: boolean;
}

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
): SeedAttribute => ({ label, type: 'SELECT', level, options, filterable });

const variants = [
  text('Couleur', 'VARIANT', { filterable: true }),
  text('Modèle', 'VARIANT', { filterable: true }),
];

/** Définitions classées dans l’ordre d’affichage. */
export const FAMILY_ATTRIBUTES: Record<string, SeedAttribute[]> = {
  cannes: [
    number('Longueur', 'VARIANT', { unit: 'm', decimals: 2, filterable: true }),
    number('Poids de lancer minimum', 'VARIANT', { unit: 'g' }),
    number('Poids de lancer maximum', 'VARIANT', {
      unit: 'g',
      filterable: true,
    }),
    number("Nombre d'éléments", 'PRODUCT'),
    select("Type d'assemblage", ['Emboîtement', 'Télescopique']),
    select('Matériau', ['Carbone', 'Composite', 'Fibre de verre']),
    number('Poids', 'VARIANT', { unit: 'g' }),
  ],
  moulinets: [
    number('Taille', 'VARIANT', { filterable: true }),
    text('Rapport de récupération', 'VARIANT'),
    number('Nombre de roulements', 'PRODUCT'),
    number('Frein maximum', 'VARIANT', { unit: 'kg', decimals: 1 }),
    text('Capacité de fil', 'VARIANT'),
    number('Poids', 'VARIANT', { unit: 'g' }),
  ],
  // Communes aux trois sous-familles, qui en héritent.
  leurres: [
    select('Nage', ['Flottant', 'Coulant', 'Suspending']),
    number('Longueur', 'VARIANT', { unit: 'mm' }),
    number('Poids', 'VARIANT', { unit: 'g', decimals: 1, filterable: true }),
    text('Couleur', 'VARIANT', { filterable: true }),
  ],
  turluttes: [number('Taille', 'VARIANT', { decimals: 1, filterable: true })],
  'hamecons-et-montages': [
    text('Taille', 'VARIANT', { filterable: true }),
    select('Type', ['Simple', 'Triple', 'Assist hook'], 'VARIANT'),
    number('Quantité par sachet', 'VARIANT'),
  ],
  'perles-et-accessoires-de-montage': [
    number('Diamètre', 'VARIANT', {
      unit: 'mm',
      decimals: 1,
      filterable: true,
    }),
    text('Couleur', 'VARIANT', { filterable: true }),
    number('Quantité par sachet', 'VARIANT'),
  ],
  accessoires: variants,
  bagagerie: variants,
};
