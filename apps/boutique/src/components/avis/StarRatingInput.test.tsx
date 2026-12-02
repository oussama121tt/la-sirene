import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { StarRatingInput } from './StarRatingInput';

afterEach(cleanup);

function Demo({
  initial = null,
  error,
  onChange,
}: {
  initial?: number | null;
  error?: string;
  onChange?: () => void;
}) {
  const [value, setValue] = useState<number | null>(initial);
  return (
    <StarRatingInput
      value={value}
      error={error}
      onChange={(next) => {
        setValue(next);
        onChange?.();
      }}
    />
  );
}

describe('StarRatingInput', () => {
  it('affiche cinq radios avec des libellés explicites', () => {
    render(<Demo />);
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(5);
    expect(screen.getByRole('radio', { name: '1 étoile' })).toBeInTheDocument();
    expect(
      screen.getByRole('radio', { name: '5 étoiles' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('radiogroup')).toHaveAccessibleName('Votre note');
  });

  it('coche la note cliquée', () => {
    const onChange = vi.fn();
    render(<Demo onChange={onChange} />);

    fireEvent.click(screen.getByRole('radio', { name: '4 étoiles' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('radio', { name: '4 étoiles' }),
    ).toHaveAttribute('aria-checked', 'true');
    expect(
      screen.getByRole('radio', { name: '3 étoiles' }),
    ).toHaveAttribute('aria-checked', 'false');
  });

  it('navigue au clavier avec les flèches et un seul arrêt de tabulation', () => {
    render(<Demo initial={4} />);
    const four = screen.getByRole('radio', { name: '4 étoiles' });
    expect(four).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('radio', { name: '3 étoiles' })).toHaveAttribute(
      'tabindex',
      '-1',
    );

    four.focus();
    fireEvent.keyDown(four, { key: 'ArrowRight' });

    const five = screen.getByRole('radio', { name: '5 étoiles' });
    expect(five).toHaveAttribute('aria-checked', 'true');
    expect(five).toHaveFocus();

    fireEvent.keyDown(five, { key: 'ArrowRight' });
    expect(
      screen.getByRole('radio', { name: '1 étoile' }),
    ).toHaveAttribute('aria-checked', 'true');
  });

  it('prévisualise au survol sans changer la valeur', () => {
    const onChange = vi.fn();
    render(<Demo initial={2} onChange={onChange} />);

    fireEvent.mouseEnter(screen.getByRole('radio', { name: '5 étoiles' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(
      screen.getByRole('radio', { name: '2 étoiles' }),
    ).toHaveAttribute('aria-checked', 'true');

    fireEvent.mouseLeave(screen.getByRole('radio', { name: '5 étoiles' }));
  });

  it('affiche le message d’erreur sous le groupe', () => {
    render(<Demo error="Choisissez une note." />);
    expect(screen.getByText('Choisissez une note.')).toBeInTheDocument();
    expect(screen.getByRole('radiogroup')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByRole('radiogroup')).toHaveAttribute(
      'aria-describedby',
    );
  });
});
