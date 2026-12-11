import 'reflect-metadata';
import { validateEnv } from './env.validation.js';

const valid = {
  PORT: '3001',
  HOST: '127.0.0.1',
  DATABASE_URL: 'postgresql://user:pass@127.0.0.1:5432/db',
  MEILI_HOST: 'http://127.0.0.1:7700',
  MEILI_API_KEY: 'cle_de_test_0123456789',
  CORS_ORIGINS: 'http://localhost:3000',
  ADMIN_ORIGINS: 'http://localhost:3002',
  UPLOAD_DIR: '../../storage/uploads',
  MEDIA_PUBLIC_URL: 'http://localhost:3001',
  BOUTIQUE_INTERNAL_URL: 'http://localhost:3000',
  SITE_PUBLIC_URL: 'http://localhost:3000',
  REVALIDATE_SECRET: 'fake-secret-for-validation-tests-only',
};

describe('validateEnv', () => {
  it('accepte une configuration complète et applique les défauts', () => {
    const env = validateEnv(valid);
    expect(env.PORT).toBe(3001);
    expect(env.THROTTLE_LIMIT).toBe(100);
    expect(env.SESSION_MAX_AGE_MINUTES).toBe(480);
    expect(env.SESSION_IDLE_MINUTES).toBe(30);
    expect(env.THROTTLE_TTL_MS).toBe(60_000);
  });

  it('traite un NODE_ENV absent comme la production', () => {
    expect(validateEnv(valid).NODE_ENV).toBe('production');
  });

  it('TRUST_PROXY est un nombre de relais, jamais un booléen cru', () => {
    expect(validateEnv(valid).TRUST_PROXY).toBe(0);
    expect(validateEnv({ ...valid, TRUST_PROXY: '1' }).TRUST_PROXY).toBe(1);
    // Compatibilité : true équivaut à un seul relais.
    expect(validateEnv({ ...valid, TRUST_PROXY: 'true' }).TRUST_PROXY).toBe(
      1,
    );
    expect(() => validateEnv({ ...valid, TRUST_PROXY: '-1' })).toThrow();
  });

  it('fournit uniquement en test les URL et le secret locaux manquants', () => {
    const env = validateEnv({
      ...valid,
      NODE_ENV: 'test',
      MEDIA_PUBLIC_URL: undefined,
      BOUTIQUE_INTERNAL_URL: undefined,
      REVALIDATE_SECRET: undefined,
    });
    expect(env.MEDIA_PUBLIC_URL).toBe('http://localhost:3001');
    expect(env.BOUTIQUE_INTERNAL_URL).toBe('http://localhost:3000');
    expect(env.REVALIDATE_SECRET).toBe(
      'test_only_revalidation_secret_0123456789',
    );
  });

  it.each(Object.keys(valid))('refuse si %s manque', (key) => {
    expect(() => validateEnv({ ...valid, [key]: undefined })).toThrow(
      `${key} : variable manquante`,
    );
  });

  it('accepte UPLOAD_DIR manquant avec STORAGE_DRIVER=s3', () => {
    const env = validateEnv({
      ...valid,
      UPLOAD_DIR: undefined,
      STORAGE_DRIVER: 's3',
      S3_ENDPOINT: 'http://127.0.0.1:9000',
      S3_BUCKET: 'bucket-test',
      S3_ACCESS_KEY_ID: 'cle-test',
      S3_SECRET_ACCESS_KEY: 'secret-test',
    });
    expect(env.UPLOAD_DIR).toBeUndefined();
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
    ['ADMIN_ORIGINS', '*'],
    ['UPLOAD_DIR', 'src/uploads'],
    ['UPLOAD_DIR', '.'],
    ['THROTTLE_LIMIT', '0'],
    ['SESSION_MAX_AGE_MINUTES', '481'],
    ['SESSION_IDLE_MINUTES', '31'],
    ['NODE_ENV', 'prod'],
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
