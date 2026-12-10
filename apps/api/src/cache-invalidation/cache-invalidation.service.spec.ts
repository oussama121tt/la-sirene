import { CacheInvalidationService } from './cache-invalidation.service.js';

function configOf(values: Record<string, string | undefined>) {
  return { get: (key: string) => values[key] } as never;
}

describe('CacheInvalidationService', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('regroupe les changements et n’attend pas la réponse de la boutique', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const config = configOf({
      BOUTIQUE_INTERNAL_URL: 'http://localhost:3000',
      REVALIDATE_SECRET: 'fake-secret-for-tests-0123456789',
    });
    const service = new CacheInvalidationService(config);
    service.invalidate('product:canne-test');
    service.invalidate('category:cannes');
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      tags: ['catalogue', 'product:canne-test', 'category:cannes'],
    });
  });

  it('prévient chaque réplique de la boutique quand BOUTIQUE_INTERNAL_URLS en liste plusieurs', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const config = configOf({
      BOUTIQUE_INTERNAL_URL: 'http://localhost:3000',
      BOUTIQUE_INTERNAL_URLS:
        'http://boutique-1:3000,http://boutique-2:3000',
      REVALIDATE_SECRET: 'fake-secret-for-tests-0123456789',
    });
    const service = new CacheInvalidationService(config);
    service.invalidate('product:canne-test');
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const calledUrls = fetchMock.mock.calls.map((call) => String(call[0])).sort();
    expect(calledUrls).toEqual([
      'http://boutique-1:3000/api/revalidate',
      'http://boutique-2:3000/api/revalidate',
    ]);
  });
});
