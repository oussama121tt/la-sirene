import { type Definition, toKey, uniqueKey } from './attribute-types.js';
import { validateAttributeValues } from './validate-values.js';

const define = (
  key: string,
  type: Definition['type'],
  extra: Partial<Definition> = {},
): Definition => ({
  key,
  label: key,
  type,
  level: 'PRODUCT',
  unit: null,
  required: false,
  min: null,
  max: null,
  decimals: 0,
  options: [],
  ...extra,
});

const options = [
  { id: 'carbone', label: 'Carbone' },
  { id: 'composite', label: 'Composite' },
];

const definitions = [
  define('longueur', 'NUMBER', {
    level: 'VARIANT',
    decimals: 2,
    min: 1,
    max: 10,
    required: true,
  }),
  define('elements', 'NUMBER', { required: true }),
  define('materiau', 'SELECT', { options }),
  define('usages', 'MULTISELECT', { options }),
  define('couleur', 'TEXT'),
  define('etanche', 'BOOLEAN', { required: true }),
];

const product = (input: Record<string, unknown>) =>
  validateAttributeValues(definitions, 'PRODUCT', {
    elements: 3,
    etanche: false,
    ...input,
  });
const variant = (longueur: unknown) =>
  validateAttributeValues(definitions, 'VARIANT', { longueur });

describe('validateAttributeValues', () => {
  it('accepte des valeurs correctes de chaque type', () => {
    expect(
      product({
        materiau: 'carbone',
        usages: ['carbone', 'composite', 'carbone'],
        couleur: '  Bleu ',
      }),
    ).toEqual({
      values: {
        elements: 3,
        etanche: false,
        materiau: 'carbone',
        usages: ['carbone', 'composite'],
        couleur: 'Bleu',
      },
      errors: {},
    });
  });

  it.each([
    ['4,20', 4.2],
    ['4.20', 4.2],
    [' 4,2 ', 4.2],
    [4.25, 4.25],
    ['10', 10],
  ])('accepte le nombre %j', (input, expected) => {
    expect(variant(input)).toEqual({
      values: { longueur: expected },
      errors: {},
    });
  });

  it.each([
    ['0,99', 'Au moins 1.'],
    ['10,01', 'Au plus 10.'],
    ['4,205', '2 décimale(s) au maximum.'],
    ['quatre', 'Saisissez un nombre.'],
    ['4,2,0', 'Saisissez un nombre.'],
    ['1e3', 'Saisissez un nombre.'],
    [Number.NaN, 'Saisissez un nombre.'],
    [true, 'Saisissez un nombre.'],
  ])('refuse le nombre %j', (input, message) => {
    expect(variant(input).errors).toEqual({ longueur: message });
  });

  it('refuse une décimale quand il en faut zéro', () => {
    expect(product({ elements: '2,5' }).errors).toEqual({
      elements: 'Saisissez un nombre entier.',
    });
  });

  it('refuse une option inconnue', () => {
    expect(
      product({ materiau: 'bois', usages: ['carbone', 'bois'] }).errors,
    ).toEqual({ materiau: 'Option inconnue.', usages: 'Option inconnue.' });
  });

  it('signale les champs obligatoires manquants ; « non » est une réponse', () => {
    expect(
      validateAttributeValues(definitions, 'PRODUCT', { couleur: '' }).errors,
    ).toEqual({
      elements: 'Champ obligatoire.',
      etanche: 'Champ obligatoire.',
    });
    expect(variant('   ').errors).toEqual({ longueur: 'Champ obligatoire.' });
    expect(product({ etanche: false }).errors).toEqual({});
  });

  it('refuse une valeur au mauvais niveau ou une clé inconnue', () => {
    expect(product({ longueur: '4,20', inconnue: 1 }).errors).toEqual({
      longueur: 'Cette caractéristique se saisit sur chaque variante.',
      inconnue: 'Caractéristique inconnue.',
    });
    expect(
      validateAttributeValues(definitions, 'VARIANT', {
        longueur: 2,
        elements: 3,
      }).errors,
    ).toEqual({
      elements: 'Cette caractéristique se saisit sur le produit.',
    });
  });

  it('ne confond pas les clés avec les propriétés de JavaScript', () => {
    const result = validateAttributeValues(
      definitions,
      'VARIANT',
      JSON.parse('{"longueur": 2, "__proto__": 1, "constructor": 1}'),
    );
    expect(Object.keys(result.errors).sort()).toEqual([
      '__proto__',
      'constructor',
    ]);
  });
});

describe('clés techniques', () => {
  it.each([
    ["Nombre d'éléments", 'nombre_d_elements'],
    ['Poids de lancer maximum', 'poids_de_lancer_maximum'],
    ['Épaisseur', 'epaisseur'],
  ])('« %s » → %s', (label, key) => {
    expect(toKey(label)).toBe(key);
  });

  it('ajoute un numéro si la clé est prise', () => {
    expect(uniqueKey('Poids', new Set(['poids', 'poids_2']))).toBe('poids_3');
  });
});
