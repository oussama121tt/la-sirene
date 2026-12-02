import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from './route';
import { revalidateTag } from 'next/cache';

vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }));

describe('route de rafraîchissement du cache', () => {
  beforeEach(() => { vi.clearAllMocks(); process.env.REVALIDATE_SECRET = 'secret-test-securise-0123456789'; });
  const send = (secret?: string, body: unknown = { tags: ['catalogue', 'product:canne-test'] }) => POST(new Request('http://localhost/api/revalidate', { method: 'POST', headers: { ...(secret ? { 'x-revalidate-secret': secret } : {}), 'content-type': 'application/json' }, body: JSON.stringify(body) }));
  it('refuse un secret absent ou erroné sans détail', async () => {
    expect((await send()).status).toBe(401);
    expect((await send('faux')).status).toBe(401);
  });
  it('valide les tags et limite leur nombre', async () => {
    expect((await send('secret-test-securise-0123456789', { tags: ['catalogue', 'bad tag'] })).status).toBe(400);
    expect((await send('secret-test-securise-0123456789', { tags: Array(11).fill('catalogue') })).status).toBe(400);
  });
  it('rafraîchit une liste de tags après authentification', async () => {
    const response = await send('secret-test-securise-0123456789');
    expect(response.status).toBe(200);
    expect(revalidateTag).toHaveBeenCalledTimes(2);
  });
  it('accepte le tag des réglages de la boutique', async () => {
    const response = await send('secret-test-securise-0123456789', { tags: ['catalogue', 'settings'] });
    expect(response.status).toBe(200);
    expect(revalidateTag).toHaveBeenCalledWith('settings', 'max');
  });
});
