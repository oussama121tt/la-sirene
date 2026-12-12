import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ReviewForm } from './ReviewForm';

afterEach(cleanup);

describe('ReviewForm', () => {
  it('refuse sans note ni texte suffisant', async () => {
    const onSubmit = vi.fn();
    render(<ReviewForm onSubmit={onSubmit} submitLabel="Publier mon avis" />);

    fireEvent.click(screen.getByRole('button', { name: 'Publier mon avis' }));

    expect(await screen.findByText('Choisissez une note.')).toBeInTheDocument();
    expect(screen.getByText('Dix caractères au moins.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('toujours le message de publication après vérification', () => {
    render(
      <ReviewForm onSubmit={async () => ({ ok: true })} submitLabel="Publier mon avis" />,
    );
    expect(
      screen.getByText('Votre avis sera publié après vérification.'),
    ).toBeInTheDocument();
  });

  it('envoie la note, le titre et le texte saisis', async () => {
    const onSubmit = vi.fn(async () => ({ ok: true as const }));
    render(<ReviewForm onSubmit={onSubmit} submitLabel="Publier mon avis" />);

    fireEvent.click(screen.getByRole('radio', { name: '4 étoiles' }));
    fireEvent.change(screen.getByLabelText('Titre (facultatif)'), {
      target: { value: 'Très bon produit' },
    });
    fireEvent.change(screen.getByLabelText('Votre avis'), {
      target: { value: 'Solide et bien fini, je recommande.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Publier mon avis' }));

    await screen.findByRole('button', { name: 'Publier mon avis' });
    expect(onSubmit).toHaveBeenCalledWith({
      rating: 4,
      title: 'Très bon produit',
      body: 'Solide et bien fini, je recommande.',
    },
    { website: '', filledIn: expect.any(Number) });
  });

  it('affiche l’erreur du serveur', async () => {
    render(
      <ReviewForm
        initialValues={{ rating: 5, title: '', body: 'Déjà assez long comme texte.' }}
        onSubmit={async () => ({ ok: false, message: 'Un avis existe déjà.' })}
        submitLabel="Publier mon avis"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Publier mon avis' }));

    expect(await screen.findByText('Un avis existe déjà.')).toBeInTheDocument();
  });
});
