import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { InternalNotes } from './InternalNotes';

afterEach(cleanup);

describe('InternalNotes', () => {
  it('accepte une note puis l’affiche dans l’historique', async () => {
    const onAdd = vi.fn(async (_text: string) => ({ ok: true as const }));
    render(<InternalNotes notes={[]} onAdd={onAdd} />);

    const textarea = screen.getByLabelText('Note interne');
    fireEvent.change(textarea, { target: { value: 'Client injoignable.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter la note' }));

    expect(await screen.findByText('Client injoignable.')).toBeInTheDocument();
    expect(onAdd).toHaveBeenCalledWith('Client injoignable.');
    expect(textarea).toHaveValue('');
  });

  it('affiche l’erreur renvoyée par l’appel', async () => {
    const onAdd = vi.fn(async () => ({
      ok: false as const,
      message: 'Note trop longue.',
    }));
    render(<InternalNotes notes={[]} onAdd={onAdd} />);

    fireEvent.change(screen.getByLabelText('Note interne'), {
      target: { value: 'x'.repeat(300) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter la note' }));

    expect(
      await screen.findByText('Note trop longue.'),
    ).toBeInTheDocument();
  });
});
