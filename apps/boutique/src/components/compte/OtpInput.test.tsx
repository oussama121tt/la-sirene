import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { OtpInput } from './OtpInput';

afterEach(cleanup);

function Demo({
  onComplete,
  error,
  disabled,
}: {
  onComplete: (code: string) => void;
  error?: string;
  disabled?: boolean;
}) {
  const [value, setValue] = useState('');
  return (
    <OtpInput
      value={value}
      onChange={setValue}
      onComplete={onComplete}
      error={error}
      disabled={disabled}
    />
  );
}

describe('OtpInput', () => {
  it('n’a qu’un seul champ, avec le bon libellé', () => {
    render(<Demo onComplete={vi.fn()} />);
    const fields = screen.getAllByRole('textbox');
    expect(fields).toHaveLength(1);
    expect(screen.getByLabelText('Code reçu par SMS')).toHaveAttribute(
      'inputmode',
      'numeric',
    );
    expect(screen.getByLabelText('Code reçu par SMS')).toHaveAttribute(
      'autocomplete',
      'one-time-code',
    );
    expect(screen.getByLabelText('Code reçu par SMS')).toHaveAttribute(
      'maxlength',
      '6',
    );
  });

  it('nettoie la saisie et n’appelle onComplete qu’à 6 chiffres', () => {
    const onComplete = vi.fn();
    render(<Demo onComplete={onComplete} />);
    const input = screen.getByLabelText('Code reçu par SMS');

    fireEvent.change(input, { target: { value: '12a3' } });
    expect(input).toHaveValue('123');
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: '1234567' } });
    expect(input).toHaveValue('123456');
    expect(onComplete).toHaveBeenCalledWith('123456');
  });

  it('accepte le collage d’un code complet', () => {
    const onComplete = vi.fn();
    render(<Demo onComplete={onComplete} />);

    fireEvent.change(screen.getByLabelText('Code reçu par SMS'), {
      target: { value: '98 76 54' },
    });

    expect(onComplete).toHaveBeenCalledWith('987654');
  });

  it('affiche et annonce l’erreur', () => {
    render(<Demo onComplete={vi.fn()} error="Code incorrect." />);
    expect(screen.getByText('Code incorrect.')).toBeInTheDocument();
    expect(screen.getByLabelText('Code reçu par SMS')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByLabelText('Code reçu par SMS')).toHaveAttribute(
      'aria-describedby',
    );
  });

  it('se désactive pendant la vérification', () => {
    render(<Demo onComplete={vi.fn()} disabled />);
    expect(screen.getByLabelText('Code reçu par SMS')).toBeDisabled();
  });
});
