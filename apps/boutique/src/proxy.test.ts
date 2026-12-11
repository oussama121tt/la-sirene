import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('proxy (CSP)', () => {
  it('un nonce différent à chaque requête, jamais de script en ligne non signé', async () => {
    const { buildCsp } = await import('./proxy');
    const first = buildCsp('abc123');
    const second = buildCsp('def456');

    expect(first).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    const scriptSrc = /script-src [^;]+/.exec(first)?.[0];
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(second).toContain("'nonce-def456'");
    expect(first).not.toEqual(second);
  });

  it('ne place jamais l’adresse de l’API dans la CSP : tout est relayé sous /api et /media', async () => {
    const { buildCsp } = await import('./proxy');
    const csp = buildCsp('abc123');

    expect(csp).not.toContain('api.example.tn');
    expect(csp).not.toContain('api-interne');
    expect(csp).toContain("img-src 'self' data:");
    expect(csp).toMatch(/connect-src 'self'(;| ws:)/);
  });

  it('pose la CSP (avec le nonce) sur la requête et sur la réponse', async () => {
    const { proxy } = await import('./proxy');
    const { NextRequest } = await import('next/server');
    const request = new NextRequest('https://la-sirene.tn/');

    const response = proxy(request);

    const csp = response.headers.get('Content-Security-Policy');
    expect(csp).toMatch(/'nonce-[0-9a-f]{32}'/);
    const nonce = /'nonce-([0-9a-f]{32})'/.exec(csp ?? '')?.[1];
    expect(
      response.headers.get('x-middleware-request-content-security-policy'),
    ).toContain(`nonce-${nonce}`);
  });

  it('retire X-Forwarded-For sur /api et /media sans reverse proxy de confiance', async () => {
    const { proxy } = await import('./proxy');
    const { NextRequest } = await import('next/server');
    const request = new NextRequest('https://la-sirene.tn/api/csrf', {
      headers: { 'x-forwarded-for': '9.9.9.9' },
    });

    const response = proxy(request);

    expect(
      response.headers.get('x-middleware-request-x-forwarded-for'),
    ).toBeNull();
  });

  it('conserve X-Forwarded-For sur /api quand TRUST_PROXY=true', async () => {
    vi.stubEnv('TRUST_PROXY', 'true');
    vi.resetModules();
    const { proxy } = await import('./proxy');
    const { NextRequest } = await import('next/server');
    const request = new NextRequest('https://la-sirene.tn/api/csrf', {
      headers: { 'x-forwarded-for': '9.9.9.9' },
    });

    const response = proxy(request);

    expect(
      response.headers.get('x-middleware-request-x-forwarded-for'),
    ).toBe('9.9.9.9');
  });
});

describe('proxy (relais vers l’API)', () => {
  it('refuse toute méthode hors liste (PROPFIND, LOCK…) avec 405', async () => {
    const { proxy } = await import('./proxy');
    const { NextRequest } = await import('next/server');
    for (const method of ['PROPFIND', 'LOCK', 'PURGE']) {
      const response = proxy(
        new NextRequest('https://la-sirene.tn/api/csrf', { method }),
      );
      expect(response.status, method).toBe(405);
    }
    for (const method of ['GET', 'POST', 'DELETE']) {
      const response = proxy(
        new NextRequest('https://la-sirene.tn/api/csrf', { method }),
      );
      expect(response.status, method).toBe(200);
    }
  });

  it('retire toutes les en-têtes d’adresse usurpables sans reverse proxy de confiance', async () => {
    const { proxy } = await import('./proxy');
    const { NextRequest } = await import('next/server');
    const response = proxy(
      new NextRequest('https://la-sirene.tn/api/csrf', {
        headers: {
          'x-forwarded-for': '9.9.9.9',
          'x-forwarded-host': 'evil.example',
          'x-real-ip': '9.9.9.9',
          forwarded: 'for=9.9.9.9',
        },
      }),
    );
    for (const name of [
      'x-forwarded-for',
      'x-forwarded-host',
      'x-real-ip',
      'forwarded',
    ]) {
      expect(
        response.headers.get(`x-middleware-request-${name}`),
        name,
      ).toBeNull();
    }
  });
});
