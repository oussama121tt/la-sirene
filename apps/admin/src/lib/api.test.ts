// Même adresse que l'admin : /api est relayé vers l'API (next.config.ts).
const API = '';

function reply(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
  });
}

const csrf = (token: string) => reply(200, { csrfToken: token });

describe('client HTTP', () => {
  const fetchMock = vi.fn();
  const replace = vi.fn();
  let client: typeof import('./api');

  beforeEach(async () => {
    vi.resetModules();
    fetchMock.mockReset();
    replace.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('window', { location: { replace } });
    client = await import('./api');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('envoie les cookies et le jeton CSRF, une seule fois demandé', async () => {
    fetchMock
      .mockResolvedValueOnce(csrf('jeton-1'))
      .mockResolvedValueOnce(reply(204))
      .mockResolvedValueOnce(reply(204));

    await client.api('/x', { method: 'POST', body: { a: 1 } });
    await client.api('/y', { method: 'POST' });

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `${API}/api/admin/auth/csrf`,
      `${API}/x`,
      `${API}/y`,
    ]);
    for (const [, init] of fetchMock.mock.calls) {
      expect(init.credentials).toBe('include');
    }
    expect(fetchMock.mock.calls[2][1].headers['X-CSRF-Token']).toBe('jeton-1');
  });

  it('ne demande pas de jeton pour un GET', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, { ok: true }));
    await expect(client.api('/x')).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sur 403, renouvelle le jeton et réessaie une fois', async () => {
    fetchMock
      .mockResolvedValueOnce(csrf('ancien'))
      .mockResolvedValueOnce(reply(403))
      .mockResolvedValueOnce(csrf('neuf'))
      .mockResolvedValueOnce(reply(403));

    await expect(client.api('/x', { method: 'POST' })).rejects.toMatchObject({
      kind: 'forbidden',
    });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock.mock.calls[3][1].headers['X-CSRF-Token']).toBe('neuf');
  });

  it('sur 401, renvoie vers /login', async () => {
    fetchMock.mockResolvedValueOnce(reply(401));
    await expect(client.api('/x')).rejects.toMatchObject({
      kind: 'unauthorized',
    });
    expect(replace).toHaveBeenCalledWith('/login');
  });

  it('sur 401 à la connexion, ne redirige pas', async () => {
    fetchMock.mockResolvedValueOnce(reply(401));
    await expect(
      client.api('/x', { redirectOn401: false }),
    ).rejects.toMatchObject({ kind: 'unauthorized' });
    expect(replace).not.toHaveBeenCalled();
  });

  it.each([
    [429, 'rate-limited'],
    [400, 'invalid'],
    [500, 'server'],
  ])('statut %i : erreur « %s »', async (status, kind) => {
    fetchMock.mockResolvedValueOnce(reply(status));
    await expect(client.api('/x')).rejects.toMatchObject({ kind });
  });

  it('signale une erreur réseau', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(client.api('/x')).rejects.toMatchObject({ kind: 'network' });
  });
});
