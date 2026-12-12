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
  // Camping
  tentes: [
    number('Capacité', 'VARIANT', { unit: 'pers.', filterable: true }),
    select('Saisons', ['3 saisons', '4 saisons']),
    number('Poids', 'VARIANT', { unit: 'kg', decimals: 1 }),
    text('Couleur', 'VARIANT', { filterable: true }),
  ],
  couchage: [
    number('Température de confort', 'VARIANT', { unit: '°C' }),
    text('Taille', 'VARIANT', { filterable: true }),
    text('Couleur', 'VARIANT', { filterable: true }),
  ],
  mobilier: [
    select('Matériau', ['Aluminium', 'Acier', 'Tissu']),
    number('Charge maximale', 'VARIANT', { unit: 'kg', filterable: true }),
    text('Couleur', 'VARIANT', { filterable: true }),
  ],
  'cuisine-et-glacieres': [
    number('Capacité', 'VARIANT', { unit: 'L', filterable: true }),
    select('Matériau', ['Plastique', 'Inox', 'Isotherme souple']),
    text('Couleur', 'VARIANT', { filterable: true }),
  ],
  eclairage: [
    number('Puissance', 'VARIANT', { unit: 'lm', filterable: true }),
    number('Autonomie', 'VARIANT', { unit: 'h' }),
    text('Couleur', 'VARIANT', { filterable: true }),
  ],
  'accessoires-de-camping': variants,
  // Plongée
  'masques-et-tubas': [
    text('Taille', 'VARIANT', { filterable: true }),
    text('Couleur', 'VARIANT', { filterable: true }),
  ],
  palmes: [
    text('Pointure', 'VARIANT', { filterable: true }),
    select('Type', ['Courtes', 'Longues'], 'VARIANT'),
    text('Couleur', 'VARIANT', { filterable: true }),
  ],
  combinaisons: [
    number('Épaisseur', 'VARIANT', { unit: 'mm', filterable: true }),
    text('Taille', 'VARIANT', { filterable: true }),
    text('Couleur', 'VARIANT', { filterable: true }),
  ],
  'chasse-sous-marine': [
    number('Longueur', 'VARIANT', { unit: 'cm', filterable: true }),
    select('Type', ['Arbalète', 'Pneumatique', 'Accessoire'], 'VARIANT'),
    text('Couleur', 'VARIANT', { filterable: true }),
  ],
  'accessoires-de-plongee': variants,
};
