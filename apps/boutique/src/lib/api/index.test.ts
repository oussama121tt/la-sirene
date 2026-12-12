// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('couche serveur des appels au catalogue', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('API_INTERNAL_URL', 'http://api-interne:3001');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('appelle les bonnes routes et transmet revalidation, tags et délai', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(Response.json({ items: [] })));
    vi.stubGlobal('fetch', fetchMock);
    const { getHome, getUniverse, getCategory, getProduct, getProducts } = await import('./index');
    await getHome();
    await getUniverse('camping');
    await getCategory('leurres');
    await getProduct('jig-akami');
    await getProducts(new URLSearchParams({ page: '2' }));

    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      'http://api-interne:3001/api/home',
      'http://api-interne:3001/api/universes/camping',
      'http://api-interne:3001/api/categories/leurres',
      'http://api-interne:3001/api/products/jig-akami',
      'http://api-interne:3001/api/products?page=2',
    ]);
    // L'accueil suit aussi les réglages (bannière, réseaux sociaux).
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ next: { revalidate: 300, tags: ['catalogue', 'settings'] } });
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ next: { tags: ['catalogue'] } });
    expect(fetchMock.mock.calls[2][1]).toMatchObject({ next: { tags: ['catalogue', 'category:leurres'] } });
    expect(fetchMock.mock.calls[3][1]).toMatchObject({ next: { tags: ['catalogue', 'product:jig-akami'] } });
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it('donne un message clair si le réseau échoue ou si l’API répond en erreur', async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(new Response(null, { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);
    const { getHome } = await import('./index');
    await expect(getHome()).rejects.toThrow('La boutique ne parvient pas à joindre le catalogue.');
    await expect(getHome()).rejects.toThrow('Le catalogue a répondu avec une erreur (503).');
  });
});
