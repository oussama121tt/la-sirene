import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('configuration de l’admin', () => {
  it('relaie l’API et ses images, par l’adresse interne si elle existe', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.tn');
    vi.stubEnv('API_INTERNAL_URL', 'http://api-interne:3001/');
    const { default: config } = await import('../next.config');
    expect(await config.rewrites?.()).toEqual([
      {
        source: '/api/:path*',
        destination: 'http://api-interne:3001/api/:path*',
      },
      {
        source: '/media/:folder(categories|products|brands|hero)/:file',
        destination: 'http://api-interne:3001/media/:folder/:file',
      },
    ]);
  });

  it('sans adresse interne, relaie vers l’adresse de l’API', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://localhost:3001');
    vi.stubEnv('API_INTERNAL_URL', undefined);
    const { default: config } = await import('../next.config');
    const [api] = (await config.rewrites?.()) as { destination: string }[];
    expect(api.destination).toBe('http://localhost:3001/api/:path*');
  });
});
