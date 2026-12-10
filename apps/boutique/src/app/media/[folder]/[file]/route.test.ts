import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

const params = (folder: string, file: string) =>
  Promise.resolve({ folder, file });

describe('relais /media de la boutique', () => {
  it('ne relaie que GET et HEAD', async () => {
    const mod = await import('./route');
    expect(Object.keys(mod).sort()).toEqual(['GET', 'HEAD']);
  });

  it('rejette un dossier hors liste blanche, sans appeler l’API', async () => {
    vi.stubEnv('API_INTERNAL_URL', 'http://api-interne:3001');
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const { GET } = await import('./route');
    const res = await GET(new Request('http://x/media/secrets/a-400.webp'), {
      params: params('secrets', 'a-400.webp'),
    });
    expect(res.status).toBe(404);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it.each([
    'a-400.webp',
    '../../etc/passwd',
    '11111111-1111-1111-1111-111111111111-400.png',
    '11111111-1111-1111-1111-111111111111-999.webp',
    '11111111-1111-1111-1111-111111111111-400.webp%2F..',
  ])('rejette un nom de fichier qui ne correspond pas : %s', async (file) => {
    vi.stubEnv('API_INTERNAL_URL', 'http://api-interne:3001');
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const { GET } = await import('./route');
    const res = await GET(new Request('http://x/media/hero/x'), {
      params: params('hero', file),
    });
    expect(res.status).toBe(404);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('relaie un fichier valide, par l’adresse interne, sans transmettre de cookie', async () => {
    vi.stubEnv('API_INTERNAL_URL', 'http://api-interne:3001');
    const file = '11111111-1111-1111-1111-111111111111-800.webp';
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(new Blob([new Uint8Array([1, 2, 3])]), {
        status: 200,
        headers: { 'content-type': 'image/webp' },
      }),
    );
    vi.stubGlobal('fetch', fetchSpy);
    const { GET } = await import('./route');
    const request = new Request('http://x/media/hero/' + file, {
      headers: { cookie: 'session=secret' },
    });
    const res = await GET(request, { params: params('hero', file) });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchSpy.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(calledUrl).toBe(`http://api-interne:3001/media/hero/${file}`);
    expect(calledInit.headers).toBeUndefined();

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/webp');
    expect(res.headers.get('cache-control')).toContain('immutable');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('renvoie 404 sans détail quand l’API elle-même ne connaît pas le fichier', async () => {
    vi.stubEnv('API_INTERNAL_URL', 'http://api-interne:3001');
    const file = '11111111-1111-1111-1111-111111111111-800.webp';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 404 })),
    );
    const { GET } = await import('./route');
    const res = await GET(new Request('http://x'), {
      params: params('hero', file),
    });
    expect(res.status).toBe(404);
  });

  it('renvoie 504 si l’API ne répond pas à temps', async () => {
    vi.stubEnv('API_INTERNAL_URL', 'http://api-interne:3001');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new DOMException('timeout', 'TimeoutError')),
    );
    const file = '11111111-1111-1111-1111-111111111111-800.webp';
    const { GET } = await import('./route');
    const res = await GET(new Request('http://x'), {
      params: params('hero', file),
    });
    expect(res.status).toBe(504);
  });
});
