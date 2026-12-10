import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SavedAddressPicker } from './SavedAddressPicker';
import type { SavedAddress } from '../compte/types';

afterEach(cleanup);

const ADDRESSES: SavedAddress[] = [
  {
    id: 'a1',
    label: 'Maison',
    isDefault: true,
    fullName: 'Amira Ben Salah',
    phone: '22345678',
    governorate: 'Tunis',
    city: 'Tunis',
    address: '12 rue de la Liberté',
  },
  {
    id: 'a2',
    label: 'Bureau',
    isDefault: false,
    fullName: 'Amira Ben Salah',
    phone: '98765432',
    governorate: 'Ariana',
    city: 'Ariana',
    address: '5 avenue Habib Bourguiba',
  },
];

describe('SavedAddressPicker', () => {
  it('affiche chaque adresse, l’adresse par défaut présélectionnée', () => {
    render(
      <SavedAddressPicker
        addresses={ADDRESSES}
        selectedId="a1"
        onSelect={() => {}}
        onUseOther={() => {}}
      />,
    );

    expect(screen.getByText('Maison')).toBeInTheDocument();
    expect(screen.getByText('Bureau')).toBeInTheDocument();
    expect(screen.getByText('Par défaut')).toBeInTheDocument();
    const radios = screen.getAllByRole('radio') as HTMLInputElement[];
    expect(radios[0].checked).toBe(true);
    expect(radios[1].checked).toBe(false);
  });

  it('change la sélection au clic', () => {
    const onSelect = vi.fn();
    render(
      <SavedAddressPicker
        addresses={ADDRESSES}
        selectedId="a1"
        onSelect={onSelect}
        onUseOther={() => {}}
      />,
    );

    fireEvent.click(screen.getAllByRole('radio')[1]);
    expect(onSelect).toHaveBeenCalledWith('a2');
  });

  it('« Utiliser une autre adresse » déclenche le rappel', () => {
    const onUseOther = vi.fn();
    render(
      <SavedAddressPicker
        addresses={ADDRESSES}
        selectedId="a1"
        onSelect={() => {}}
        onUseOther={onUseOther}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Utiliser une autre adresse' }),
    );
    expect(onUseOther).toHaveBeenCalled();
  });
});
