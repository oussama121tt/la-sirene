import {
  chooseValue,
  choiceAxes,
  defaultVariant,
  fixedAxes,
  isAvailable,
  selectionOf,
  variantBySku,
  type Axis,
  type Variant,
} from './variants';

const make = (
  sku: string,
  attributes: Record<string, unknown>,
  price: string,
  stockStatus: Variant['stockStatus'] = 'IN_STOCK',
): Variant => ({
  id: sku,
  sku,
  label: sku,
  attributes,
  attributesFormatted: [],
  price,
  compareAtPrice: null,
  stockStatus,
});

// Taille × couleur, avec des combinaisons impossibles (3,5 Rose, 2,5 Orange).
const variants = [
  make('A', { taille: 2.5, couleur: 'Rose' }, '20.000'),
  make('B', { taille: 3, couleur: 'Rose' }, '22.000', 'OUT_OF_STOCK'),
  make('C', { taille: 3, couleur: 'Orange' }, '19.500'),
  make('D', { taille: 3.5, couleur: 'Orange' }, '25.000'),
];
const axes: Axis[] = [
  {
    key: 'taille',
    label: 'Taille',
    options: [2.5, 3, 3.5].map((value) => ({
      value: value as never,
      label: String(value),
    })),
  },
  {
    key: 'couleur',
    label: 'Couleur',
    options: ['Rose', 'Orange'].map((value) => ({ value, label: value })),
  },
];

describe('variante par défaut', () => {
  it('est la moins chère en stock', () => {
    expect(defaultVariant(variants)?.sku).toBe('C');
  });
  it('ignore les ruptures tant qu’il reste du stock', () => {
    expect(
      defaultVariant([
        make('X', {}, '5.000', 'OUT_OF_STOCK'),
        make('Y', {}, '9.000'),
      ])?.sku,
    ).toBe('Y');
  });
  it('prend la moins chère si tout est en rupture', () => {
    expect(
      defaultVariant([
        make('X', {}, '9.000', 'OUT_OF_STOCK'),
        make('Y', {}, '5.000', 'OUT_OF_STOCK'),
      ])?.sku,
    ).toBe('Y');
  });
  it('compare en millimes entiers (pas de virgule flottante)', () => {
    expect(
      defaultVariant([make('X', {}, '10.100'), make('Y', {}, '10.099')])?.sku,
    ).toBe('Y');
  });
  it('est nulle sans variante', () => {
    expect(defaultVariant([])).toBeNull();
  });
});

describe('sélection par axes', () => {
  it('lit les choix d’une variante', () => {
    expect(selectionOf(variants[0], axes)).toEqual({
      taille: 2.5,
      couleur: 'Rose',
    });
  });

  it('désactive une valeur sans variante avec les autres choix', () => {
    const selection = selectionOf(variants[0], axes); // 2,5 Rose
    expect(isAvailable(variants, selection, 'couleur', 'Rose')).toBe(true);
    expect(isAvailable(variants, selection, 'couleur', 'Orange')).toBe(false);
    expect(isAvailable(variants, selection, 'taille', 3)).toBe(true);
    expect(isAvailable(variants, selection, 'taille', 3.5)).toBe(false);
  });

  it('choisit la variante qui garde les autres choix', () => {
    const selection = selectionOf(variants[2], axes); // 3 Orange
    expect(chooseValue(variants, selection, 'taille', 3.5)?.sku).toBe('D');
    expect(chooseValue(variants, selection, 'couleur', 'Rose')?.sku).toBe('B');
    expect(chooseValue(variants, selection, 'taille', 2.5)).toBeNull();
  });

  it('gère les valeurs multiples d’une variante', () => {
    const multi = make('M', { usage: ['mer', 'rivière'] }, '1.000');
    expect(isAvailable([multi], {}, 'usage', 'mer')).toBe(true);
    expect(isAvailable([multi], {}, 'usage', 'lac')).toBe(false);
  });
});

describe('adresse et axes', () => {
  it('ignore un code inconnu', () => {
    expect(variantBySku(variants, 'C')?.sku).toBe('C');
    expect(variantBySku(variants, 'ZZZ')).toBeNull();
    expect(variantBySku(variants, null)).toBeNull();
  });

  it('ne garde que les axes où un choix existe', () => {
    const single: Axis = {
      key: 'poids',
      label: 'Poids',
      options: [{ value: 1 as never, label: '1' }],
    };
    expect(choiceAxes([...axes, single]).map((axis) => axis.key)).toEqual([
      'taille',
      'couleur',
    ]);
    expect(fixedAxes([...axes, single]).map((axis) => axis.key)).toEqual([
      'poids',
    ]);
  });
});
