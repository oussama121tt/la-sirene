import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FailedJobsList } from './failed-jobs-list';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

describe('FailedJobsList', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('liste les tâches, affiche le détail au clic, puis relance', async () => {
    fetchMock
      .mockResolvedValueOnce(
        json({
          items: [
            {
              id: 'abc',
              task: 'email.envoi',
              attempts: 6,
              message: 'Panne SMTP',
              failedAt: '2026-12-10T10:00:00Z',
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        json({
          id: 'abc',
          task: 'email.envoi',
          attempts: 6,
          message: 'Panne SMTP',
          failedAt: '2026-12-10T10:00:00Z',
          dataKeys: ['template'],
        }),
      )
      .mockResolvedValueOnce(json({ csrfToken: 'jeton' }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(json({ items: [] }));

    render(<FailedJobsList />);

    await screen.findByText('email.envoi');
    fireEvent.click(screen.getByRole('button', { name: /email\.envoi/ }));

    await screen.findByText('Panne SMTP');
    fireEvent.click(screen.getByRole('button', { name: 'Relancer' }));

    await screen.findByText('Aucune tâche en échec pour le moment.');
  });

  it('aucune tâche en échec', async () => {
    fetchMock.mockResolvedValueOnce(json({ items: [] }));

    render(<FailedJobsList />);

    await screen.findByText('Aucune tâche en échec pour le moment.');
  });
});
