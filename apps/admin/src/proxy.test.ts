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
