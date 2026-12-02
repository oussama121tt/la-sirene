'use client';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ModerationFilters } from './ModerationFilters';
import type { ModerationFiltersValue } from './ModerationFilters';

afterEach(cleanup);

describe('ModerationFilters', () => {
  it('transmet le statut choisi', () => {
    const onChange = vi.fn();
    render(
      <ModerationFilters
        value={{ status: 'ALL' }}
        onChange={onChange}
        counts={{ PENDING: 1, APPROVED: 1 }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'En attente(1)' }));
    expect(onChange).toHaveBeenCalledWith({ status: 'PENDING' });

    fireEvent.click(screen.getByRole('button', { name: 'Publiées(1)' }));
    expect(onChange).toHaveBeenCalledWith({ status: 'APPROVED' });
  });

  it('ouvre le panneau des filtres sur téléphone', () => {
    const value: ModerationFiltersValue = { status: 'ALL' };
    render(
      <ModerationFilters value={value} onChange={() => undefined} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Filtres' }));
    expect(
      screen.getByRole('dialog', { name: 'Filtres des avis' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(
      screen.queryByRole('dialog', { name: 'Filtres des avis' }),
    ).toBeNull();
  });
});
