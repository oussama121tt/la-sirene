import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ShopProvider } from '../shop-provider';
import { ChatErrorBanner } from './ChatErrorBanner';

afterEach(cleanup);

describe('ChatErrorBanner', () => {
  it('affiche la panne, permet de réessayer et d’appeler', () => {
    const onRetry = vi.fn();
    render(
      <ShopProvider value={{ name: 'La Sirène', phone: '+21622345678' }}>
        <ChatErrorBanner onRetry={onRetry} />
      </ShopProvider>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Le conseiller est momentanément indisponible.',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    expect(
      screen.getByRole('link', { name: 'Appeler la boutique' }),
    ).toHaveAttribute('href', 'tel:+21622345678');
  });

  it('sans numéro dans les réglages, pas de lien d’appel', () => {
    render(<ChatErrorBanner onRetry={() => undefined} />);
    expect(
      screen.queryByRole('link', { name: 'Appeler la boutique' }),
    ).toBeNull();
  });
});
