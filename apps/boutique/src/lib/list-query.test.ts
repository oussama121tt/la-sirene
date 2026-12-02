import {
  activeCount,
  cleared,
  EMPTY_FILTERS,
  frenchNumber,
  normalizeNumber,
  parseListQuery,
  parseRange,
  toApiParams,
  toQueryString,
  toURLSearchParams,
} from './list-query';

const parse = (query: string) => parseListQuery(new URLSearchParams(query));

describe('parseListQuery', () => {
  it('lit les filtres, le tri et la page', () => {
    expect(
      parse(
        'subfamily=turluttes&brand=sele&brand=akami&priceMin=2,5&priceMax=40' +
          '&inStock=true&promo=true&f.taille=2.5-3&f.couleur=Rose&f.couleur=Orange' +
          '&sort=price_asc&page=3',
      ),
    ).toEqual({
      ...EMPTY_FILTERS,
      subfamily: ['turluttes'],
      brand: ['sele', 'akami'],
      priceMin: '2.5',
      priceMax: '40',
      inStock: true,
      promo: true,
      attributes: { taille: ['2.5-3'], couleur: ['Rose', 'Orange'] },
      sort: 'price_asc',
      page: 3,
    });
  });

  it('accepte des listes séparées par des virgules', () => {
    expect(parse('brand=sele,akami').brand).toEqual(['sele', 'akami']);
  });

  it('ignore tout ce qui est inconnu ou invalide', () => {
    expect(
      parse(
        'brand=Sele" OR x&subfamily=a b&priceMin=abc&priceMax=-1&sort=stock' +
          '&page=0&inStock=oui&f.BAD KEY=x&f.ok=&inconnu=1',
      ),
    ).toEqual(EMPTY_FILTERS);
  });

  it('borne la page et nettoie les valeurs', () => {
    expect(parse('page=99999').page).toBe(50);
    expect(parse('page=2.5').page).toBe(1);
    expect(parse(`f.couleur=${'a'.repeat(101)}`).attributes).toEqual({});
    expect(parse('f.couleur=a%00b').attributes).toEqual({});
  });
});

describe('toQueryString', () => {
  it('est vide sans filtre, et relit ce qu’il écrit', () => {
    expect(toQueryString(EMPTY_FILTERS)).toBe('');
    const filters = parse(
      'brand=sele&priceMin=2.5&f.taille=2.5-3&f.couleur=Rose&sort=name&page=2',
    );
    expect(parse(toQueryString(filters).slice(1))).toEqual(filters);
  });

  it('n’écrit pas la page 1', () => {
    expect(toQueryString({ ...EMPTY_FILTERS, brand: ['sele'] })).toBe(
      '?brand=sele',
    );
  });
});

describe('toApiParams', () => {
  const filters = { ...EMPTY_FILTERS, brand: ['sele'], sort: 'name' as const };

  it('ajoute la catégorie de la route', () => {
    const params = toApiParams({ kind: 'category', slug: 'leurres' }, filters, {
      page: 2,
      facets: false,
    });
    expect(params.get('category')).toBe('leurres');
    expect(params.get('page')).toBe('2');
    expect(params.get('facets')).toBe('false');
    expect(params.get('limit')).toBe('24');
  });

  it('la marque de la route remplace celle de l’adresse', () => {
    const params = toApiParams({ kind: 'brand', slug: 'akami' }, filters, {
      page: 1,
      facets: true,
    });
    expect(params.getAll('brand')).toEqual(['akami']);
    expect(params.has('page')).toBe(false);
    expect(params.has('facets')).toBe(false);
  });

  it('les promos imposent promo=true', () => {
    expect(
      toApiParams({ kind: 'promo' }, EMPTY_FILTERS, {
        page: 1,
        facets: true,
      }).get('promo'),
    ).toBe('true');
  });
});

describe('aides', () => {
  it('compte les filtres posés', () => {
    expect(activeCount(EMPTY_FILTERS)).toBe(0);
    expect(
      activeCount({
        ...EMPTY_FILTERS,
        subfamily: ['turluttes'],
        brand: ['sele'],
        priceMin: '1',
        priceMax: '2',
        attributes: { taille: ['2.5-3'], couleur: ['Rose', 'Orange'] },
      }),
    ).toBe(6);
    expect(activeCount({ ...EMPTY_FILTERS, promo: true }, ['promo'])).toBe(0);
  });

  it('efface les filtres mais garde le tri', () => {
    expect(
      cleared({ ...EMPTY_FILTERS, brand: ['sele'], sort: 'name', page: 3 }),
    ).toEqual({ ...EMPTY_FILTERS, sort: 'name' });
  });

  it('lit les nombres et les plages', () => {
    expect(normalizeNumber(' 2,5 ')).toBe('2.5');
    expect(normalizeNumber('2,5,1')).toBeNull();
    expect(normalizeNumber('')).toBeNull();
    expect(parseRange('2.5-3')).toEqual({ min: '2.5', max: '3' });
    expect(parseRange('x')).toBeNull();
    expect(frenchNumber('12.500')).toBe('12,5');
    expect(frenchNumber(3)).toBe('3');
  });

  it('convertit les paramètres d’une page Next', () => {
    expect(
      toURLSearchParams({ a: '1', b: ['2', '3'], c: undefined }).toString(),
    ).toBe('a=1&b=2&b=3');
  });
});
