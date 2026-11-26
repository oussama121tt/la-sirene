import 'reflect-metadata';
import { validateEnv } from './env.validation.js';

const valid = {
  PORT: '3001',
  HOST: '127.0.0.1',
  DATABASE_URL: 'postgresql://user:pass@127.0.0.1:5432/db',
  MEILI_HOST: 'http://127.0.0.1:7700',
  MEILI_API_KEY: 'cle_de_test_0123456789',
  CORS_ORIGINS: 'http://localhost:3000,http://localhost:3002',
};

describe('validateEnv', () => {
  it('accepte une configuration complète et applique les défauts', () => {
    const env = validateEnv(valid);
    expect(env.PORT).toBe(3001);
    expect(env.THROTTLE_LIMIT).toBe(100);
    expect(env.THROTTLE_TTL_MS).toBe(60_000);
  });

  it.each(Object.keys(valid))('refuse si %s manque', (key) => {
    expect(() => validateEnv({ ...valid, [key]: undefined })).toThrow(
      `${key} : variable manquante`,
    );
  });

  it.each([
    ['PORT', 'abc'],
    ['PORT', '70000'],
    ['HOST', 'pas une adresse'],
    ['DATABASE_URL', 'mysql://x'],
    ['MEILI_HOST', 'ftp://x'],
    ['MEILI_API_KEY', 'court'],
    ['CORS_ORIGINS', '*'],
    ['CORS_ORIGINS', 'http://localhost:3000/'],
    ['THROTTLE_LIMIT', '0'],
  ])('refuse %s=%s', (key, value) => {
    expect(() => validateEnv({ ...valid, [key]: value })).toThrow(key);
  });

  it('ne recopie pas les valeurs dans le message d’erreur', () => {
    expect(() =>
      validateEnv({ ...valid, DATABASE_URL: 'secret-a-ne-pas-afficher' }),
    ).toThrow(
      expect.objectContaining({
        message: expect.not.stringContaining('secret-a-ne-pas-afficher'),
      }),
    );
  });
});
