import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('middleware (CSP)', () => {
  it('un nonce différent à chaque requête, jamais de script en ligne non signé', async () => {
    vi.stubEnv('SITE_URL', 'https://la-sirene.tn');
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.tn');
    const { buildCsp } = await import('../middleware');
    const first = buildCsp('abc123');
    const second = buildCsp('def456');

    expect(first).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    const scriptSrc = /script-src [^;]+/.exec(first)?.[0];
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(second).toContain("'nonce-def456'");
    expect(first).not.toEqual(second);
  });

  it('ne place jamais une URL interne dans la CSP', async () => {
    vi.stubEnv('SITE_URL', 'https://la-sirene.tn');
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.tn');
    vi.stubEnv('API_INTERNAL_URL', 'http://api-interne:3001');
    const { buildCsp } = await import('../middleware');
    const csp = buildCsp('abc123');

    expect(csp).toContain('https://api.example.tn');
    expect(csp).not.toContain('api-interne');
  });

  it('pose le nonce sur la requête et sur la réponse', async () => {
    vi.stubEnv('SITE_URL', 'https://la-sirene.tn');
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.tn');
    const { middleware } = await import('../middleware');
    const { NextRequest } = await import('next/server');
    const request = new NextRequest('https://la-sirene.tn/');

    const response = middleware(request);

    const csp = response.headers.get('Content-Security-Policy');
    expect(csp).toMatch(/'nonce-[0-9a-f]{32}'/);
    const nonce = /'nonce-([0-9a-f]{32})'/.exec(csp ?? '')?.[1];
    expect(response.headers.get('x-middleware-request-x-nonce')).toBe(nonce);
  });
});
