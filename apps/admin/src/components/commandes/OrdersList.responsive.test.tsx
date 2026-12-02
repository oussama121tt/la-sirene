import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { OrdersList } from './OrdersList';
import type { AdminOrderListItem } from './types';

afterEach(cleanup);

const ORDER: AdminOrderListItem = {
  id: 'o1',
  number: 'LS-2026-0001',
  createdAt: '2026-12-02T09:00:00Z',
  customerName: 'Amira Ben Salah',
  phone: '22345678',
  governorate: 'Tunis',
  itemCount: 2,
  total: '12500.000',
  status: 'PENDING',
  paymentStatus: 'UNPAID',
};

describe('OrdersList sur téléphone et ordinateur', () => {
  for (const width of [320, 1280]) {
    it(`se rend à ${width} px`, () => {
      render(
        <div data-testid={`width-${width}`} style={{ width }}>
          <OrdersList orders={[ORDER]} />
        </div>,
      );

      expect(screen.getByTestId(`width-${width}`)).toBeInTheDocument();
      expect(screen.getByRole('table')).toBeInTheDocument();
      expect(screen.getAllByText('LS-2026-0001')).toHaveLength(2);
    });
  }
});
