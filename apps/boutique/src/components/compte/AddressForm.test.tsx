import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AddressForm, type AddressFormValues } from './AddressForm';

afterEach(cleanup);

function fill(overrides: Partial<AddressFormValues> = {}) {
  const values: AddressFormValues = {
    label: 'Maison',
    isDefault: false,
    fullName: 'Amira Ben Salah',
    phone: '22 345 678',
    governorate: 'Tunis',
    city: 'La Marsa',
    address: '12 rue des Pêcheurs',
    note: 'Sonner deux fois.',
    ...overrides,
  };

  fireEvent.change(screen.getByLabelText('Nom de l’adresse (facultatif)'), {
    target: { value: values.label ?? '' },
  });
  fireEvent.change(screen.getByLabelText('Nom et prénom'), {
    target: { value: values.fullName },
  });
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
  if (values.isDefault) {
    fireEvent.click(screen.getByLabelText('Adresse par défaut'));
  }
}

describe('AddressForm', () => {
  it('préremplit les champs, le libellé et la case par défaut', () => {
    render(
      <AddressForm
        initial={{
          label: 'Travail',
          isDefault: true,
          fullName: 'Amira',
          phone: '22345678',
          governorate: 'Sfax',
          city: 'Sfax',
          address: 'Avenue Habib Bourguiba',
        }}
        onSubmit={async () => ({ ok: true })}
      />,
    );

    expect(screen.getByLabelText('Nom de l’adresse (facultatif)')).toHaveValue(
      'Travail',
    );
    expect(screen.getByLabelText('Gouvernorat')).toHaveValue('Sfax');
    expect(screen.getByLabelText('Adresse par défaut')).toBeChecked();
    expect(
      screen.getByLabelText('Nom de l’adresse (facultatif)'),
    ).toHaveAttribute('maxlength', '30');
  });

  it('valide les champs obligatoires avant l’envoi', () => {
    const onSubmit = vi.fn(async () => ({ ok: true as const }));
    render(<AddressForm onSubmit={onSubmit} />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Enregistrer l’adresse' }),
    );

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Nom et prénom')).toHaveFocus();
    expect(
      screen.getByText('Indiquez votre nom et prénom.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Choisissez votre gouvernorat.'),
    ).toBeInTheDocument();
  });

  it('envoie l’adresse normalisée avec le libellé et le défaut', async () => {
    const onSubmit = vi.fn(async (_values: AddressFormValues) => ({
      ok: true as const,
    }));
    render(<AddressForm onSubmit={onSubmit} />);

    fill({ fullName: '  Amira Ben Salah  ', phone: '+216 22 345 678', isDefault: true });
    fireEvent.click(
      screen.getByRole('button', { name: 'Enregistrer l’adresse' }),
    );

    expect(
      await screen.findByRole('button', { name: 'Enregistrer l’adresse' }),
    ).toBeInTheDocument();
    expect(onSubmit).toHaveBeenCalledWith({
      label: 'Maison',
      isDefault: true,
      fullName: 'Amira Ben Salah',
      phone: '22345678',
      governorate: 'Tunis',
      city: 'La Marsa',
      address: '12 rue des Pêcheurs',
      note: 'Sonner deux fois.',
    });
  });

  it('transforme un libellé vide en null', async () => {
    const onSubmit = vi.fn(async (_values: AddressFormValues) => ({
      ok: true as const,
    }));
    render(<AddressForm onSubmit={onSubmit} />);

    fill({ label: null });
    fireEvent.click(
      screen.getByRole('button', { name: 'Enregistrer l’adresse' }),
    );

    expect(await screen.findByRole('button', { name: 'Enregistrer l’adresse' }))
      .toBeInTheDocument();
    expect(onSubmit.mock.calls[0][0].label).toBeNull();
  });

  it('affiche les erreurs du serveur', async () => {
    render(
      <AddressForm
        onSubmit={async () => ({
          ok: false,
          errors: { city: 'Cette ville n’est pas desservie.' },
          message: 'Vérifiez votre adresse.',
        })}
      />,
    );

    fill();
    fireEvent.click(
      screen.getByRole('button', { name: 'Enregistrer l’adresse' }),
    );

    expect(
      await screen.findByText('Cette ville n’est pas desservie.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Vérifiez votre adresse.',
    );
  });
});
