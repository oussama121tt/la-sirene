import {
  formatMillimes,
  formatPrice,
  margin,
  priceInput,
  priceRange,
  priceValue,
  toMillimes,
} from './money';

describe('montants', () => {
  it('lit les dinars en millimes entiers, virgule ou point', () => {
    expect(toMillimes('189,900')).toBe(189900n);
    expect(toMillimes('189.9')).toBe(189900n);
    expect(toMillimes('1 250')).toBe(1_250_000n);
    expect(toMillimes('0,001')).toBe(1n);
    for (const text of ['', 'abc', '1,0001', '-1', '1,2,3']) {
      expect(toMillimes(text), text).toBeNull();
    }
  });

  it('affiche « 189,900 DT » et les fourchettes', () => {
    expect(formatPrice('189.900')).toBe('189,900 DT');
    expect(formatPrice('5')).toBe('5,000 DT');
    expect(priceRange('189.900', '189.900')).toBe('189,900 DT');
    expect(priceRange('189.900', '229.000')).toBe('de 189,900 à 229,000 DT');
    expect(priceRange(null, null)).toBe('Sans prix');
  });

  it('sépare les milliers par une espace insécable fine', () => {
    expect(formatPrice('13204.800')).toBe('13\u202F204,800 DT');
    expect(formatPrice('999.999')).toBe('999,999 DT');
    expect(formatPrice('1000')).toBe('1\u202F000,000 DT');
    expect(formatMillimes('1234567890')).toBe('1\u202F234\u202F567,890 DT');
    expect(priceRange('1000', '100000')).toBe(
      'de 1\u202F000,000 à 100\u202F000,000 DT',
    );
    // Un montant recopié depuis l'écran reste lisible.
    expect(toMillimes('13\u202F204,800')).toBe(13_204_800n);
    // Les champs de saisie restent sans séparateur.
    expect(priceInput('13204.800')).toBe('13204,800');
  });

  it('convertit la saisie pour l’API', () => {
    expect(priceInput('189.900')).toBe('189,900');
    expect(priceInput(null)).toBe('');
    expect(priceValue(' 189,900 ')).toBe('189.900');
    expect(priceValue('   ')).toBeNull();
  });

  it('calcule la marge sans erreur d’arrondi', () => {
    expect(margin('189,900', '120,000')).toBe('Marge : 69,900 DT, soit 36,8 %');
    // 0,3 - 0,2 vaut exactement 0,100 (et non 0,09999999999999998).
    expect(margin('0,300', '0,200')).toBe('Marge : 0,100 DT, soit 33,3 %');
    // Arrondi au dixième le plus proche, la moitié vers le haut.
    expect(margin('8', '7,001')).toBe('Marge : 0,999 DT, soit 12,5 %');
    expect(margin('100000', '0,001')).toBe(
      'Marge : 99\u202F999,999 DT, soit 100,0 %',
    );
  });

  it('montre une marge négative ou nulle', () => {
    expect(margin('100', '120')).toBe('Marge : -20,000 DT, soit -20,0 %');
    expect(margin('100', '100')).toBe('Marge : 0,000 DT, soit 0,0 %');
  });

  it('ne calcule rien sans les deux prix', () => {
    expect(margin('', '10')).toBeNull();
    expect(margin('10', '')).toBeNull();
    expect(margin('0', '10')).toBeNull();
  });
});
