import {
  cooccurrences,
  MAX_ITEMS_PER_ORDER,
  MIN_SCORE,
  PER_PRODUCT,
} from './cooccurrence.js';

const score = (pairs: ReturnType<typeof cooccurrences>, a: string, b: string) =>
  pairs.find((p) => p.productId === a && p.relatedProductId === b)?.score;

describe('cooccurrences', () => {
  it('compte les commandes où deux produits apparaissent ensemble, dans les deux sens', () => {
    const pairs = cooccurrences([
      ['canne', 'moulinet'],
      ['moulinet', 'canne', 'leurre'],
      ['canne', 'moulinet'],
    ]);
    expect(score(pairs, 'canne', 'moulinet')).toBe(3);
    expect(score(pairs, 'moulinet', 'canne')).toBe(3);
  });

  it(`ignore une paire sous le seuil (${MIN_SCORE} commandes)`, () => {
    const pairs = cooccurrences([
      ['a', 'b'],
      ['a', 'c', 'b'],
    ]);
    expect(score(pairs, 'a', 'b')).toBe(2);
    expect(score(pairs, 'a', 'c')).toBeUndefined();
  });

  it('un produit commandé deux fois dans la même commande ne compte qu’une fois', () => {
    const pairs = cooccurrences([
      ['a', 'a', 'b'],
      ['b', 'a'],
    ]);
    expect(score(pairs, 'a', 'b')).toBe(2);
  });

  it('une commande d’un seul produit, ou démesurée, ne crée rien', () => {
    const huge = Array.from(
      { length: MAX_ITEMS_PER_ORDER + 1 },
      (_, i) => `p${i}`,
    );
    expect(cooccurrences([['a'], ['a'], huge, huge])).toEqual([]);
  });

  it(`garde les ${PER_PRODUCT} meilleurs compagnons, les plus fréquents d’abord`, () => {
    const orders: string[][] = [];
    for (let i = 0; i < PER_PRODUCT + 3; i += 1) {
      orders.push(['a', `b${String(i).padStart(2, '0')}`]);
      orders.push(['a', `b${String(i).padStart(2, '0')}`]);
    }
    // « fort » est le plus fréquent.
    orders.push(['a', 'fort'], ['a', 'fort'], ['a', 'fort']);
    const pairs = cooccurrences(orders).filter((p) => p.productId === 'a');
    expect(pairs).toHaveLength(PER_PRODUCT);
    expect(pairs[0]).toMatchObject({ relatedProductId: 'fort', score: 3 });
  });

  it('est stable : même entrée, même sortie', () => {
    const orders = [
      ['a', 'b', 'c'],
      ['c', 'b', 'a'],
      ['b', 'a'],
    ];
    expect(cooccurrences(orders)).toEqual(cooccurrences([...orders].reverse()));
  });
});
