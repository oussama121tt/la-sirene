import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AddressCard } from './AddressCard';
import type { SavedAddress } from './types';

afterEach(cleanup);

const ADDRESS: SavedAddress = {
  id: 'adresse-1',
  label: 'Maison',
  isDefault: false,
  fullName: 'Amira Ben Salah',
  phone: '22345678',
  governorate: 'Tunis',
  city: 'La Marsa',
  address: '12 rue des Pêcheurs',
  note: 'Sonner deux fois.',
};

const handlers = () => ({
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  onSetDefault: vi.fn(),
});

describe('AddressCard', () => {
  it('affiche le libellé et toute l’adresse', () => {
    render(<AddressCard address={ADDRESS} {...handlers()} />);

    expect(screen.getByText('Maison')).toBeInTheDocument();
    expect(screen.getByText('Amira Ben Salah')).toBeInTheDocument();
    expect(screen.getByText('+216 22 345 678')).toBeInTheDocument();
    expect(screen.getByText('12 rue des Pêcheurs')).toBeInTheDocument();
    expect(screen.getByText('La Marsa, Tunis')).toBeInTheDocument();
    expect(screen.getByText('Note : Sonner deux fois.')).toBeInTheDocument();
  });

  it('utilise « Adresse » quand le libellé manque', () => {
    render(
      <AddressCard address={{ ...ADDRESS, label: null }} {...handlers()} />,
    );
    expect(screen.getByText('Adresse')).toBeInTheDocument();
  });

  it('affiche le badge de l’adresse par défaut sans le bouton', () => {
    render(
      <AddressCard address={{ ...ADDRESS, isDefault: true }} {...handlers()} />,
    );
    expect(screen.getByText('Par défaut')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Définir par défaut' }),
    ).toBeNull();
  });

  it('supprime seulement au deuxième clic', () => {
    const h = handlers();
    render(<AddressCard address={ADDRESS} {...h} />);

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    expect(h.onDelete).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'Confirmer la suppression' }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmer la suppression' }),
    );
    expect(h.onDelete).toHaveBeenCalledTimes(1);
  });

  it('déclenche la modification et le passage par défaut', () => {
    const h = handlers();
    render(<AddressCard address={ADDRESS} {...h} />);

    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Définir par défaut' }),
    );

    expect(h.onEdit).toHaveBeenCalledTimes(1);
    expect(h.onSetDefault).toHaveBeenCalledTimes(1);
  });
});
