import { describe, expect, it } from 'vitest';

describe('proxy (CSP)', () => {
  it('ne place jamais l’adresse de l’API dans la CSP : tout est relayé sous /api et /media', async () => {
    const { proxy } = await import('./proxy');
    const { NextRequest } = await import('next/server');
    const response = proxy(new NextRequest('https://admin.la-sirene.tn/'));

    const csp = response.headers.get('Content-Security-Policy') ?? '';
    expect(csp).not.toContain('api.');
    expect(csp).not.toContain('api-interne');
    expect(csp).toContain("img-src 'self' data: blob:");
    expect(csp).toMatch(/connect-src 'self'(;| ws:)/);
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
