import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('configuration de la boutique', () => {
  it('échoue clairement sans URL publique, même si une URL interne existe', async () => {
    vi.stubEnv('SITE_URL', 'https://la-sirene.tn');
    vi.stubEnv('NEXT_PUBLIC_API_URL', '');
    vi.stubEnv('API_INTERNAL_URL', 'http://api-interne:3001');
    await expect(import('../next.config')).rejects.toThrow(
      "NEXT_PUBLIC_API_URL manquante : adresse publique de l'API",
    );
  });

  it('ne place jamais une URL interne dans les en-têtes envoyés au navigateur', async () => {
    vi.stubEnv('SITE_URL', 'https://la-sirene.tn');
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.tn');
    vi.stubEnv('API_INTERNAL_URL', 'http://api-interne:3001');
    const { default: config } = await import('../next.config');
    const headers = await config.headers?.();
    const csp = headers
      ?.flatMap((entry) => entry.headers)
      .find((header) => header.key === 'Content-Security-Policy')?.value;
    expect(csp).toContain('https://api.example.tn');
    expect(csp).not.toContain('api-interne');
  });

  it('échoue clairement sans SITE_URL', async () => {
    vi.stubEnv('SITE_URL', '');
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.tn');
    await expect(import('../next.config')).rejects.toThrow(
      'SITE_URL manquante',
    );
  });
});
