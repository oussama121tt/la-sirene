import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ForgotPasswordForm } from './ForgotPasswordForm';

afterEach(cleanup);

describe('ForgotPasswordForm', () => {
  it('envoie l’adresse puis affiche le même message', async () => {
    const onSubmit = vi.fn(async () => undefined);
    render(<ForgotPasswordForm onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText('E-mail'), {
      target: { value: 'amira@example.tn' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Recevoir le lien' }));
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledWith('amira@example.tn'));
    expect(
      await screen.findByText(/Si cette adresse correspond à un compte/),
    ).toBeInTheDocument();
  });
});
