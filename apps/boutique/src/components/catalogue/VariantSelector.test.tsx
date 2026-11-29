import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import {
  VariantSelector,
  type VariantOption,
} from './VariantSelector';

afterEach(cleanup);

const OPTIONS: VariantOption[] = [
  { id: '3-60', label: '3,60 m', stockStatus: 'IN_STOCK' },
  { id: '4-20', label: '4,20 m', stockStatus: 'LOW_STOCK' },
  { id: '4-50', label: '4,50 m', stockStatus: 'OUT_OF_STOCK' },
];

function Harness() {
  const [value, setValue] = useState<string | null>(null);
  return (
    <VariantSelector
      label="Longueur"
      options={OPTIONS}
      value={value}
      onChange={setValue}
    />
  );
}

describe('VariantSelector', () => {
  it('sélectionne une option au clic', () => {
    render(<Harness />);
    const option = screen.getByRole('radio', { name: '4,20 m' });
    expect(option).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(option);

    expect(
      screen.getByRole('radio', { name: '4,20 m' }),
    ).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('Longueur :', { exact: false })).toBeInTheDocument();
  });

  it('affiche la valeur choisie en gras', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('radio', { name: '4,20 m' }));
    const strong = screen.getByText('4,20 m', { selector: 'strong' });
    expect(strong).toBeInTheDocument();
  });

  it('navigue aux flèches du clavier', () => {
    render(<Harness />);
    const first = screen.getByRole('radio', { name: '3,60 m' });
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowRight' });

    const second = screen.getByRole('radio', { name: '4,20 m' });
    expect(second).toHaveAttribute('aria-checked', 'true');
    expect(second).toHaveFocus();

    fireEvent.keyDown(second, { key: 'ArrowLeft' });
    expect(
      screen.getByRole('radio', { name: '3,60 m' }),
    ).toHaveAttribute('aria-checked', 'true');
  });

  it('laisse une option en rupture sélectionnable', () => {
    render(<Harness />);
    const option = screen.getByRole('radio', {
      name: /4,50 m/,
    });
    expect(option).toHaveClass('line-through');
    fireEvent.click(option);
    expect(option).toHaveAttribute('aria-checked', 'true');
  });

  it('reste atteignable au clavier si la valeur ne correspond à rien', () => {
    render(
      <VariantSelector
        label="Longueur"
        options={OPTIONS}
        value="disparue"
        onChange={() => {}}
      />,
    );
    expect(
      screen.getAllByRole('radio').map((radio) => radio.tabIndex),
    ).toEqual([0, -1, -1]);
  });

  it('expose un groupe de boutons radio', () => {
    render(<Harness />);
    expect(
      screen.getByRole('radiogroup', { name: 'Longueur' }),
    ).toBeInTheDocument();
  });
});
