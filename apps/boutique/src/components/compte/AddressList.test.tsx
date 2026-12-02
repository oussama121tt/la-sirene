import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AddressList } from './AddressList';
import type { SavedAddress } from './types';

afterEach(cleanup);

function address(id: string, label: string | null, isDefault = false): SavedAddress {
  return {
    id,
    label,
    isDefault,
    fullName: 'Amira Ben Salah',
    phone: '22345678',
    governorate: 'Tunis',
    city: 'La Marsa',
    address: '12 rue des Pêcheurs',
  };
}

const handlers = () => ({
  onAdd: vi.fn(),
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  onSetDefault: vi.fn(),
});

describe('AddressList', () => {
  it('affiche l’état vide et le bouton d’ajout', () => {
    const h = handlers();
    render(<AddressList addresses={[]} {...h} />);

    expect(screen.getByText('Aucune adresse enregistrée')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une adresse' }));
    expect(h.onAdd).toHaveBeenCalledTimes(1);
  });

  it('transmet l’identifiant de chaque adresse', () => {
    const h = handlers();
    render(
      <AddressList
        addresses={[address('a1', 'Maison', true), address('a2', 'Travail')]}
        {...h}
      />,
    );

    expect(screen.getByText('Maison')).toBeInTheDocument();
    expect(screen.getByText('Travail')).toBeInTheDocument();
    expect(screen.getByText('Par défaut')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Modifier' })[1]);
    fireEvent.click(screen.getAllByRole('button', { name: 'Supprimer' })[0]);
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmer la suppression' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Définir par défaut' }),
    );

    expect(h.onEdit).toHaveBeenCalledWith('a2');
    expect(h.onDelete).toHaveBeenCalledWith('a1');
    expect(h.onSetDefault).toHaveBeenCalledWith('a2');
  });

  it('plafonne à cinq adresses', () => {
    const h = handlers();
    render(
      <AddressList
        addresses={[
          address('a1', 'Maison'),
          address('a2', 'Travail'),
          address('a3', 'Famille'),
          address('a4', 'Bureau'),
          address('a5', 'Pêche'),
        ]}
        {...h}
      />,
    );

    expect(screen.getByText('5 adresses au maximum')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ajouter une adresse' }),
    ).toBeNull();
  });
});
