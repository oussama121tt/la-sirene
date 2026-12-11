import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PeriodSelector } from './PeriodSelector';
import type { Period } from './types';

afterEach(cleanup);

function Demo({
  initial = '30d',
  onRangeChange,
}: {
  initial?: Period;
  onRangeChange?: (range: { from: string; to: string }) => void;
}) {
  return (
    <PeriodSelector
      value={initial}
      onChange={() => undefined}
      onRangeChange={onRangeChange}
    />
  );
}

describe('PeriodSelector', () => {
  it('présente les cinq périodes comme un groupe de radios', () => {
    render(<Demo />);
    expect(screen.getByRole('radiogroup', { name: 'Période' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByRole('radio', { name: '30 jours' })).toBeChecked();
  });

  it('change de période', () => {
    const onChange = vi.fn();
    render(<PeriodSelector value="today" onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: '7 jours' }));
    expect(onChange).toHaveBeenCalledWith('7d');
  });

  it('affiche les deux dates en mode personnalisé', () => {
    render(<Demo initial="custom" />);
    expect(screen.getByLabelText('Du')).toBeInTheDocument();
    expect(screen.getByLabelText('Au')).toBeInTheDocument();
  });

  it('accepte une plage valide et la transmet', () => {
    const onRangeChange = vi.fn();
    render(<Demo initial="custom" onRangeChange={onRangeChange} />);

    fireEvent.change(screen.getByLabelText('Du'), {
      target: { value: '2026-11-01' },
    });
    fireEvent.change(screen.getByLabelText('Au'), {
      target: { value: '2026-11-30' },
    });

    expect(onRangeChange).toHaveBeenLastCalledWith({
      from: '2026-11-01',
      to: '2026-11-30',
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('refuse une date de début après la fin', () => {
    render(<Demo initial="custom" />);

    fireEvent.change(screen.getByLabelText('Du'), {
      target: { value: '2026-11-30' },
    });
    fireEvent.change(screen.getByLabelText('Au'), {
      target: { value: '2026-11-01' },
    });

    expect(
      screen.getByText('La date de début doit précéder la date de fin.'),
    ).toBeInTheDocument();
  });

  it('refuse une plage de plus de 366 jours', () => {
    render(<Demo initial="custom" />);

    fireEvent.change(screen.getByLabelText('Du'), {
      target: { value: '2026-01-01' },
    });
    fireEvent.change(screen.getByLabelText('Au'), {
      target: { value: '2027-01-02' },
    });

    expect(
      screen.getByText('La période ne peut pas dépasser 366 jours.'),
    ).toBeInTheDocument();
  });

  // Sans ce confinement, Chromium (émulation mobile) élargit toute la
  // fenêtre visuelle à la largeur défilante de cette liste de boutons, au
  // lieu de la laisser défiler dans sa propre boîte — vu avec le test
  // anti-débordement à 320 px, invisible en jsdom.
  it('confine la liste défilante (contain: layout)', () => {
    render(<Demo />);
    expect(screen.getByRole('radiogroup').className).toContain('[contain:layout]');
  });
});
