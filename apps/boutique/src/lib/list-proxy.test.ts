import { allowedParams } from './list-proxy';

describe('allowedParams', () => {
  it('garde les paramètres de liste, y compris les caractéristiques', () => {
    const result = allowedParams(
      new URLSearchParams(
        'category=leurres&brand=sele&brand=akami&f.taille=2.5-3&sort=name&page=2&limit=1&facets=false',
      ),
    );
    expect(result.toString()).toBe(
      'category=leurres&brand=sele&brand=akami&f.taille=2.5-3&sort=name&page=2&limit=1&facets=false',
    );
  });

  it('ignore tout le reste', () => {
    const result = allowedParams(
      new URLSearchParams(
        'filter=status%3DDRAFT&admin=1&f.BAD=1&f.=1&f.a%20b=1&__proto__=x&brand=sele',
      ),
    );
    expect(result.toString()).toBe('brand=sele');
  });
});
