import { CacheInvalidationService } from './cache-invalidation.service.js';

describe('CacheInvalidationService', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('regroupe les changements et n’attend pas la réponse de la boutique', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const config = {
      get: (key: string) =>
        key === 'BOUTIQUE_INTERNAL_URL'
          ? 'http://localhost:3000'
          : 'fake-secret-for-tests-0123456789',
    } as never;
    const service = new CacheInvalidationService(config);
    service.invalidate('product:canne-test');
    service.invalidate('category:cannes');
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      tags: ['catalogue', 'product:canne-test', 'category:cannes'],
    });
  });
});
