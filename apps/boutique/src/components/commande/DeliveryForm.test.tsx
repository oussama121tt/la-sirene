import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { DeliveryAddress } from './types';
import { DeliveryForm, type DeliveryResult } from './DeliveryForm';

afterEach(cleanup);

function fillAddress(overrides: Partial<DeliveryAddress> = {}) {
  const values = {
    fullName: 'Amira Ben Salah',
    phone: '22 345 678',
    governorate: 'Tunis',
    city: 'La Marsa',
    address: '12 rue des Pêcheurs, près de la pharmacie',
    note: 'Sonner deux fois.',
    ...overrides,
  };

  if (values.fullName !== undefined) {
    fireEvent.change(screen.getByLabelText('Nom et prénom'), {
      target: { value: values.fullName },
    });
  }
  fireEvent.change(screen.getByLabelText('Téléphone'), {
    target: { value: values.phone },
  });
  fireEvent.change(screen.getByLabelText('Gouvernorat'), {
    target: { value: values.governorate },
  });
  fireEvent.change(screen.getByLabelText('Ville ou délégation'), {
    target: { value: values.city },
  });
  fireEvent.change(screen.getByLabelText('Adresse'), {
    target: { value: values.address },
  });
  fireEvent.change(screen.getByLabelText(/Note pour le livreur/), {
    target: { value: values.note ?? '' },
  });

  return values;
}

describe('DeliveryForm', () => {
  it('préremplit les valeurs initiales', () => {
    render(
      <DeliveryForm
        initialValues={{ fullName: 'Ali', governorate: 'Sfax' }}
        onSubmit={vi.fn(async () => ({ ok: true as const }))}
      />,
    );
    expect(screen.getByLabelText('Nom et prénom')).toHaveValue('Ali');
    expect(screen.getByLabelText('Gouvernorat')).toHaveValue('Sfax');
  });

  it('valide un champ à la perte du focus', () => {
    render(
      <DeliveryForm onSubmit={vi.fn(async () => ({ ok: true as const }))} />,
    );
    const fullName = screen.getByLabelText('Nom et prénom');

    fireEvent.change(fullName, { target: { value: 'A' } });
    expect(
      screen.queryByText('Indiquez votre nom et prénom.'),
    ).toBeNull();

    fireEvent.blur(fullName);
    expect(
      screen.getByText('Indiquez votre nom et prénom.'),
    ).toBeInTheDocument();
    expect(fullName).toHaveAttribute('aria-invalid', 'true');
    expect(fullName).toHaveAttribute('aria-describedby');
  });

  it('place le focus sur le premier champ en erreur à l’envoi', () => {
    const onSubmit = vi.fn(async () => ({ ok: true as const }));
    render(<DeliveryForm onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Nom et prénom')).toHaveFocus();
    expect(
      screen.getByText('Numéro invalide : 8 chiffres, par exemple 22 345 678.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Choisissez votre gouvernorat.'),
    ).toBeInTheDocument();
  });

  it('envoie le téléphone normalisé et les champs nettoyés', async () => {
    const onSubmit = vi.fn(async (_values: DeliveryAddress) => ({
      ok: true as const,
    }));
    render(<DeliveryForm onSubmit={onSubmit} />);

    fillAddress({ fullName: '  Amira Ben Salah  ', phone: '+216 22 345 678' });
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toEqual({
      fullName: 'Amira Ben Salah',
      phone: '22345678',
      governorate: 'Tunis',
      city: 'La Marsa',
      address: '12 rue des Pêcheurs, près de la pharmacie',
      note: 'Sonner deux fois.',
    });
  });

  it('affiche les erreurs renvoyées par le serveur', async () => {
    const onSubmit = vi.fn(
      async (): Promise<DeliveryResult> => ({
        ok: false,
        errors: { city: 'Cette ville n’est pas desservie.' },
        message: 'Vérifiez votre adresse.',
      }),
    );
    render(<DeliveryForm onSubmit={onSubmit} />);

    fillAddress();
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }));

    expect(
      await screen.findByText('Cette ville n’est pas desservie.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Vérifiez votre adresse.',
    );
    expect(screen.getByLabelText('Ville ou délégation')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByLabelText('Ville ou délégation')).toHaveFocus();
  });

  it('désactive le bouton pendant l’envoi', async () => {
    let resolve: ((result: DeliveryResult) => void) | undefined;
    const onSubmit = vi.fn(
      () =>
        new Promise<DeliveryResult>((done) => {
          resolve = done;
        }),
    );
    render(<DeliveryForm onSubmit={onSubmit} />);

    fillAddress();
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }));

    const button = await screen.findByRole('button', { name: 'Envoi…' });
    expect(button).toBeDisabled();

    resolve?.({ ok: true });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Continuer' })).toBeEnabled(),
    );
  });

  it('compte les caractères de la note', () => {
    render(
      <DeliveryForm onSubmit={vi.fn(async () => ({ ok: true as const }))} />,
    );
    const note = screen.getByLabelText(/Note pour le livreur/);
    fireEvent.change(note, { target: { value: 'Bonjour' } });
    expect(screen.getByText('7 / 300')).toBeInTheDocument();
    expect(note).toHaveAttribute('maxlength', '300');
  });
});
