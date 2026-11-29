import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FilterChip } from './FilterChip';

afterEach(cleanup);

describe('FilterChip', () => {
  it('retire le filtre au clic sur la croix', () => {
    const onRemove = vi.fn();
    render(<FilterChip label="Cannes" onRemove={onRemove} />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Retirer le filtre : Cannes' }),
    );
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Cannes')).toBeInTheDocument();
  });
});
