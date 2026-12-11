import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ForgotPasswordForm } from './forgot-password-form';

describe('ForgotPasswordForm', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('envoie l’adresse puis affiche le même message, quelle que soit l’adresse', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ csrfToken: 'jeton' }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    render(<ForgotPasswordForm />);
    fireEvent.change(screen.getByLabelText('Adresse e-mail'), {
      target: { value: 'amira@example.tn' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Recevoir le lien' }));

    await screen.findByText(/Si cette adresse correspond à un compte/);
    const body = JSON.parse(fetchMock.mock.calls.at(-1)![1].body as string);
    expect(body).toEqual({ email: 'amira@example.tn' });
  });
});
