import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ProfileForm } from './ProfileForm';
import type { CustomerProfile } from './types';

afterEach(cleanup);

const PROFILE: CustomerProfile = {
  fullName: 'Amira Ben Salah',
  phone: '22345678',
  email: null,
};

describe('ProfileForm', () => {
  it('préremplit le nom et laisse l’e-mail vide', () => {
    render(
      <ProfileForm initial={PROFILE} onSubmit={async () => ({ ok: true })} />,
    );
    expect(screen.getByLabelText('Nom et prénom')).toHaveValue(
      'Amira Ben Salah',
    );
    expect(screen.getByLabelText('E-mail (facultatif)')).toHaveValue('');
  });

  it('affiche le téléphone en lecture seule', () => {
    render(
      <ProfileForm initial={PROFILE} onSubmit={async () => ({ ok: true })} />,
    );
    expect(screen.getByText('+216 22 345 678')).toBeInTheDocument();
    expect(
      screen.queryByRole('textbox', { name: 'Téléphone' }),
    ).toBeNull();
    expect(
      screen.getByText('Pour changer de numéro, contactez-nous.'),
    ).toBeInTheDocument();
  });

  it('refuse un nom trop court sans appeler le serveur', async () => {
    const onSubmit = vi.fn(async () => ({ ok: true as const }));
    render(<ProfileForm initial={PROFILE} onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Nom et prénom'), {
      target: { value: 'A' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText('Indiquez votre nom et prénom (2 à 80 caractères).'),
    ).toBeInTheDocument();
  });

  it('refuse un e-mail mal formé', () => {
    const onSubmit = vi.fn(async () => ({ ok: true as const }));
    render(<ProfileForm initial={PROFILE} onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('E-mail (facultatif)'), {
      target: { value: 'amira@' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Adresse e-mail invalide.')).toBeInTheDocument();
  });

  it('envoie les valeurs nettoyées et confirme', async () => {
    const onSubmit = vi.fn(async (_values: unknown) => ({ ok: true as const }));
    render(<ProfileForm initial={PROFILE} onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Nom et prénom'), {
      target: { value: '  Amira B.  ' },
    });
    fireEvent.change(screen.getByLabelText('E-mail (facultatif)'), {
      target: { value: ' amira@example.tn ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('Informations enregistrées')).toBeInTheDocument();
    expect(onSubmit).toHaveBeenCalledWith({
      fullName: 'Amira B.',
      email: 'amira@example.tn',
    });
  });

  it('envoie null quand l’e-mail est vidé', async () => {
    const onSubmit = vi.fn(async (_values: unknown) => ({ ok: true as const }));
    render(
      <ProfileForm
        initial={{ ...PROFILE, email: 'amira@example.tn' }}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(screen.getByLabelText('E-mail (facultatif)'), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('Informations enregistrées')).toBeInTheDocument();
    expect(onSubmit).toHaveBeenCalledWith({
      fullName: 'Amira Ben Salah',
      email: null,
    });
  });

  it('affiche les erreurs du serveur', async () => {
    render(
      <ProfileForm
        initial={PROFILE}
        onSubmit={async () => ({
          ok: false,
          errors: { email: 'Cet e-mail est déjà utilisé.' },
          message: 'Vérifiez vos informations.',
        })}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(
      await screen.findByText('Cet e-mail est déjà utilisé.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Vérifiez vos informations.',
    );
  });
});
