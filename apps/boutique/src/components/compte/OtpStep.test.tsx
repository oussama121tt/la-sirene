import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { OtpStep, type OtpResult } from './OtpStep';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const props = () => ({
  phone8: '22345678',
  onVerify: vi.fn(
    async (_code: string): Promise<OtpResult> => ({ ok: true }),
  ),
  onResend: vi.fn(async () => undefined),
  onChangePhone: vi.fn(),
});

describe('OtpStep', () => {
  it('affiche le numéro masqué et le lien de modification', () => {
    const p = props();
    render(<OtpStep {...p} resendAfterSeconds={10} />);

    expect(screen.getByText('Code envoyé au +216 •• ••• 678.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Modifier le numéro' }));
    expect(p.onChangePhone).toHaveBeenCalledTimes(1);
  });

  it('décompte les secondes puis propose de renvoyer le code', () => {
    render(<OtpStep {...props()} resendAfterSeconds={3} />);

    expect(
      screen.getByRole('button', { name: 'Renvoyer le code dans 0:03' }),
    ).toBeDisabled();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(
      screen.getByRole('button', { name: 'Renvoyer le code dans 0:02' }),
    ).toBeDisabled();

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(
      screen.getByRole('button', { name: 'Renvoyer le code' }),
    ).toBeEnabled();
  });

  it('vérifie automatiquement un code complet', async () => {
    const p = props();
    render(<OtpStep {...p} resendAfterSeconds={10} />);

    await act(async () => {
      fireEvent.change(screen.getByLabelText('Code reçu par SMS'), {
        target: { value: '123456' },
      });
    });

    expect(p.onVerify).toHaveBeenCalledWith('123456');
  });

  it('affiche l’erreur du serveur et vide le champ', async () => {
    const p = props();
    p.onVerify.mockResolvedValueOnce({
      ok: false,
      message: 'Code incorrect ou expiré.',
    });
    render(<OtpStep {...p} resendAfterSeconds={10} />);

    await act(async () => {
      fireEvent.change(screen.getByLabelText('Code reçu par SMS'), {
        target: { value: '123456' },
      });
    });

    expect(
      screen.getByText('Code incorrect ou expiré.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Code reçu par SMS')).toHaveValue('');
  });

  it('relance le compte à rebours après un renvoi', async () => {
    const p = props();
    render(<OtpStep {...p} resendAfterSeconds={2} />);

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Renvoyer le code' }));
    });

    expect(p.onResend).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: 'Renvoyer le code dans 0:02' }),
    ).toBeDisabled();
  });
});
