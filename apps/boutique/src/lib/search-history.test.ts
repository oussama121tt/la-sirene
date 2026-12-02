import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
  MAX_RECENT,
} from './search-history';

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('recherches récentes', () => {
  it('garde les 5 dernières, la plus récente en tête', () => {
    for (const q of ['canne', 'moulinet', 'turlute', 'jig', 'perles', 'sac']) {
      addRecentSearch(q);
    }
    expect(getRecentSearches()).toEqual([
      'sac',
      'perles',
      'jig',
      'turlute',
      'moulinet',
    ]);
    expect(getRecentSearches()).toHaveLength(MAX_RECENT);
  });

  it('ne répète pas une recherche, quelle que soit la casse', () => {
    addRecentSearch('Canne');
    addRecentSearch('turlute');
    addRecentSearch('canne');
    expect(getRecentSearches()).toEqual(['canne', 'turlute']);
  });

  it('ignore les saisies trop courtes', () => {
    addRecentSearch(' c ');
    expect(getRecentSearches()).toEqual([]);
  });

  it('s’efface', () => {
    addRecentSearch('canne');
    clearRecentSearches();
    expect(getRecentSearches()).toEqual([]);
  });

  it('ignore un contenu abîmé', () => {
    localStorage.setItem('recherches-recentes', '{pas du json');
    expect(getRecentSearches()).toEqual([]);
    localStorage.setItem('recherches-recentes', '[1, "canne", {}]');
    expect(getRecentSearches()).toEqual(['canne']);
  });

  it('marche sans stockage (accès refusé)', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('refusé');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('refusé');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('refusé');
    });
    expect(getRecentSearches()).toEqual([]);
    expect(() => addRecentSearch('canne')).not.toThrow();
    expect(() => clearRecentSearches()).not.toThrow();
  });
});
