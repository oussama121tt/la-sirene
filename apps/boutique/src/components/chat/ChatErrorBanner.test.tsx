import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SHOP_PHONE } from '../../lib/shop';
import { ChatErrorBanner } from './ChatErrorBanner';

afterEach(cleanup);

describe('ChatErrorBanner', () => {
  it('affiche la panne, permet de réessayer et d’appeler', () => {
    const onRetry = vi.fn();
    render(<ChatErrorBanner onRetry={onRetry} />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Le conseiller est momentanément indisponible.',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    expect(
      screen.getByRole('link', { name: 'Appeler la boutique' }),
    ).toHaveAttribute('href', `tel:${SHOP_PHONE}`);
  });
});
