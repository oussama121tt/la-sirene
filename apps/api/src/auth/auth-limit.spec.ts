import { AUTH_LIMIT_DEFAULT, authLimit } from './auth-limit.js';

describe('authLimit', () => {
  it('vaut 5 par défaut', () => {
    expect(AUTH_LIMIT_DEFAULT).toBe(5);
    expect(authLimit({ NODE_ENV: 'test' })).toBe(5);
    expect(authLimit({})).toBe(5);
  });

  it('ignore la variable hors environnement de test', () => {
    for (const NODE_ENV of ['production', 'development', undefined]) {
      expect(authLimit({ NODE_ENV, AUTH_THROTTLE_LIMIT: '1000' })).toBe(5);
    }
  });

  it('la lit en environnement de test, si elle est valide', () => {
    expect(authLimit({ NODE_ENV: 'test', AUTH_THROTTLE_LIMIT: '1000' })).toBe(
      1000,
    );
    for (const bad of ['0', '-3', 'abc', '2.5', '']) {
      expect(authLimit({ NODE_ENV: 'test', AUTH_THROTTLE_LIMIT: bad })).toBe(5);
    }
  });
});
