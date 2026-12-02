import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { CouponList } from './CouponList';
import type { Coupon } from '../../lib/promos/discount';

afterEach(cleanup);

function coupon(overrides: Partial<Coupon> = {}): Coupon {
  return {
    id: 'c1',
    code: 'SAINT15',
    kind: 'PERCENT',
    value: '15',
    minSubtotal: null,
    startsAt: null,
    endsAt: null,
    usageLimit: 100,
    usedCount: 3,
    active: true,
    ...overrides,
  };
}

describe('CouponList', () => {
  it('affiche les codes promo et leur état', () => {
    render(
      <CouponList
        coupons={[
          coupon(),
          coupon({
            id: 'c2',
            code: 'ETE10',
            kind: 'AMOUNT',
            value: '10.000',
            usedCount: 0,
            usageLimit: 5,
          }),
        ]}
      />,
    );

    const list = screen.getByRole('list');
    expect(within(list).getByText('SAINT15')).toBeInTheDocument();
    expect(within(list).getByText('15 %')).toBeInTheDocument();
    expect(within(list).getByText(/3 \/ 100/)).toBeInTheDocument();

    const table = screen.getByRole('table');
    expect(within(table).getByText('ETE10')).toBeInTheDocument();
    expect(within(table).getByText('Montant 10,000')).toBeInTheDocument();
  });

  it('affiche un état vide', () => {
    render(<CouponList coupons={[]} />);
    expect(screen.getByText('Aucun code promo')).toBeInTheDocument();
  });

  it('se rend à 320 px et 1280 px', () => {
    for (const width of [320, 1280]) {
      const { unmount } = render(
        <div data-testid={`width-${width}`} style={{ width }}>
          <CouponList coupons={[coupon()]} />
        </div>,
      );

      expect(screen.getByTestId(`width-${width}`)).toBeInTheDocument();
      expect(screen.getByRole('table')).toBeInTheDocument();
      expect(screen.getAllByText('SAINT15')).toHaveLength(2);
      unmount();
    }
  });
});
