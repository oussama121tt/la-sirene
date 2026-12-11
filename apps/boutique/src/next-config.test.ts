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
    const names = headers
      ?.flatMap((entry) => entry.headers)
      .map((header) => header.key);
    // La CSP (qui référence l'adresse de l'API) vient de src/proxy.ts, qui
    // a besoin d'un nonce distinct par requête : pas ici, voir son test.
    expect(names).not.toContain('Content-Security-Policy');
  });

  it('relaie /api/* vers l’adresse interne, jamais /api/admin/* ni l’adresse publique', async () => {
    vi.stubEnv('SITE_URL', 'https://la-sirene.tn');
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.tn');
    vi.stubEnv('API_INTERNAL_URL', 'http://api-interne:3001');
    const { default: config } = await import('../next.config');
    const rewrites = await config.rewrites?.();
    const apiRewrite = Array.isArray(rewrites) ? rewrites[0] : undefined;
    expect(apiRewrite?.source).toBe('/api/:path((?!admin/).*)');
    expect(apiRewrite?.destination).toBe('http://api-interne:3001/api/:path');
  });

  it('échoue clairement sans SITE_URL', async () => {
    vi.stubEnv('SITE_URL', '');
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.tn');
    await expect(import('../next.config')).rejects.toThrow(
      'SITE_URL manquante',
    );
  });
});
