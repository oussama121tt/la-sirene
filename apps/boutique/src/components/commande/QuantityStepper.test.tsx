import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QuantityStepper } from './QuantityStepper';

afterEach(cleanup);

describe('QuantityStepper', () => {
  it('augmente et diminue la quantité', () => {
    const onChange = vi.fn();
    render(
      <QuantityStepper
        value={2}
        max={5}
        onChange={onChange}
        productName="Canne Horizon"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Augmenter la quantité' }),
    );
    expect(onChange).toHaveBeenLastCalledWith(3);

    fireEvent.click(
      screen.getByRole('button', { name: 'Diminuer la quantité' }),
    );
    expect(onChange).toHaveBeenLastCalledWith(1);
  });

  it('désactive les boutons aux bornes', () => {
    const { rerender } = render(
      <QuantityStepper value={1} max={5} onChange={vi.fn()} productName="Canne" />,
    );
    expect(
      screen.getByRole('button', { name: 'Diminuer la quantité' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Augmenter la quantité' }),
    ).toBeEnabled();

    rerender(
      <QuantityStepper value={5} max={5} onChange={vi.fn()} productName="Canne" />,
    );
    expect(
      screen.getByRole('button', { name: 'Augmenter la quantité' }),
    ).toBeDisabled();
    expect(screen.getByText('Stock maximum atteint')).toBeInTheDocument();
  });

  it('recale une saisie hors bornes à la perte du focus', () => {
    const onChange = vi.fn();
    render(
      <QuantityStepper
        value={2}
        max={5}
        onChange={onChange}
        productName="Canne"
      />,
    );
    const input = screen.getByRole('textbox', {
      name: 'Quantité de Canne',
    });

    fireEvent.change(input, { target: { value: '9' } });
    fireEvent.blur(input);

    expect(onChange).toHaveBeenCalledWith(5);
    expect(input).toHaveValue('5');
  });

  it('remonte au minimum une saisie trop basse', () => {
    const onChange = vi.fn();
    render(
      <QuantityStepper
        value={3}
        max={5}
        onChange={onChange}
        productName="Canne"
      />,
    );
    const input = screen.getByRole('textbox', {
      name: 'Quantité de Canne',
    });

    fireEvent.change(input, { target: { value: '0' } });
    fireEvent.blur(input);

    expect(onChange).toHaveBeenCalledWith(1);
    expect(input).toHaveValue('1');
  });

  it('ignore les caractères non numériques', () => {
    const onChange = vi.fn();
    render(
      <QuantityStepper
        value={2}
        max={5}
        onChange={onChange}
        productName="Canne"
      />,
    );
    const input = screen.getByRole('textbox', {
      name: 'Quantité de Canne',
    });

    fireEvent.change(input, { target: { value: 'a2b' } });
    expect(input).toHaveValue('2');
  });

  it('se désactive entièrement quand demandé', () => {
    render(
      <QuantityStepper
        value={2}
        max={5}
        onChange={vi.fn()}
        productName="Canne"
        disabled
      />,
    );
    expect(screen.getByRole('textbox')).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Augmenter la quantité' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Diminuer la quantité' }),
    ).toBeDisabled();
  });
});
