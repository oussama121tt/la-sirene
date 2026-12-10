import { cleanup, render, screen } from '@testing-library/react';
import { CustomerBlock } from './CustomerBlock';

afterEach(cleanup);

describe('CustomerBlock', () => {
  it('affiche le nom, le téléphone et l’adresse', () => {
    render(
      <CustomerBlock
        customerName="Amira Ben Salah"
        phone="22345678"
        governorate="Tunis"
        city="La Marsa"
        address="12 rue des Pêcheurs"
      />,
    );
    expect(screen.getByText('Amira Ben Salah')).toBeInTheDocument();
    expect(screen.getByText('+216 22 345 678')).toBeInTheDocument();
    expect(screen.getByText('Tunis · 12 rue des Pêcheurs, La Marsa')).toBeInTheDocument();
    expect(screen.queryByText('Compte client')).toBeNull();
  });

  it('affiche l’e-mail, la note et le badge compte client quand ils existent', () => {
    render(
      <CustomerBlock
        customerName="Amira Ben Salah"
        phone="22345678"
        email="amira@example.tn"
        governorate="Tunis"
        city="La Marsa"
        address="12 rue des Pêcheurs"
        note="Sonner deux fois"
        hasAccount
      />,
    );
    expect(screen.getByText('amira@example.tn')).toBeInTheDocument();
    expect(screen.getByText('Sonner deux fois')).toBeInTheDocument();
    expect(screen.getByText('Compte client')).toBeInTheDocument();
  });
});
