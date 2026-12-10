import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ProfileForm } from './ProfileForm';
import type { CustomerProfile } from './types';

afterEach(cleanup);

const PROFILE: CustomerProfile = {
  fullName: 'Amira Ben Salah',
  phone: '22345678',
  email: 'amira@example.tn',
};

describe('ProfileForm', () => {
  it('préremplit le nom et le téléphone, affiche l’e-mail en lecture seule', () => {
    render(
      <ProfileForm initial={PROFILE} onSubmit={async () => ({ ok: true })} />,
    );
    expect(screen.getByLabelText('Nom et prénom')).toHaveValue(
      'Amira Ben Salah',
    );
    expect(screen.getByLabelText('Téléphone (facultatif)')).toHaveValue(
      '22345678',
    );
    expect(screen.getByText('amira@example.tn')).toBeInTheDocument();
    expect(
      screen.queryByRole('textbox', { name: 'E-mail' }),
    ).toBeNull();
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
      screen.getByText('Indiquez votre nom et prénom (3 à 80 caractères).'),
    ).toBeInTheDocument();
  });

  it('refuse un téléphone invalide', () => {
    const onSubmit = vi.fn(async () => ({ ok: true as const }));
    render(<ProfileForm initial={PROFILE} onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Téléphone (facultatif)'), {
      target: { value: '123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText('Numéro invalide : 8 chiffres, par exemple 22 345 678.'),
    ).toBeInTheDocument();
  });

  it('envoie les valeurs nettoyées et confirme', async () => {
    const onSubmit = vi.fn(async (_values: unknown) => ({ ok: true as const }));
    render(<ProfileForm initial={PROFILE} onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Nom et prénom'), {
      target: { value: '  Amira B.  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('Informations enregistrées')).toBeInTheDocument();
    expect(onSubmit).toHaveBeenCalledWith({
      fullName: 'Amira B.',
      phone: '22345678',
    });
  });

  it('envoie null quand le téléphone est vidé', async () => {
    const onSubmit = vi.fn(async (_values: unknown) => ({ ok: true as const }));
    render(<ProfileForm initial={PROFILE} onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Téléphone (facultatif)'), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('Informations enregistrées')).toBeInTheDocument();
    expect(onSubmit).toHaveBeenCalledWith({
      fullName: 'Amira Ben Salah',
      phone: null,
    });
  });

  it('affiche les erreurs du serveur', async () => {
    render(
      <ProfileForm
        initial={PROFILE}
        onSubmit={async () => ({
          ok: false,
          errors: { fullName: 'Nom déjà utilisé.' },
          message: 'Vérifiez vos informations.',
        })}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('Nom déjà utilisé.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Vérifiez vos informations.',
    );
  });
});
