import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { CouponField, type CouponResult } from './CouponField';

afterEach(cleanup);

function Demo({
  onApply,
  initialCode = null,
}: {
  onApply: (code: string) => Promise<CouponResult>;
  initialCode?: string | null;
}) {
  const [code, setCode] = useState<string | null>(initialCode);

  return (
    <CouponField
      appliedCode={code}
      onApply={async (entered) => {
        const result = await onApply(entered);
        if (result.ok) {
          setCode(entered);
        }
        return result;
      }}
      onRemove={() => setCode(null)}
    />
  );
}

async function openAndType(value: string) {
  fireEvent.click(
    screen.getByRole('button', { name: 'Vous avez un code promo ?' }),
  );
  fireEvent.change(screen.getByLabelText('Code promo'), {
    target: { value },
  });
}

describe('CouponField', () => {
  it('normalise le code et l’applique', async () => {
    const onApply = vi.fn().mockResolvedValue({ ok: true });
    render(<Demo onApply={onApply} />);

    await openAndType(' promo 10 ');
    const input = screen.getByLabelText('Code promo');
    expect(input).toHaveValue('PROMO10');

    fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }));

    expect(await screen.findByText('PROMO10')).toBeInTheDocument();
    expect(onApply).toHaveBeenCalledWith('PROMO10');
  });

  it('affiche le message d’erreur renvoyé', async () => {
    const onApply = vi
      .fn()
      .mockResolvedValue({ ok: false, message: 'Code inconnu.' });
    render(<Demo onApply={onApply} />);

    await openAndType('INCONNU');
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }));

    expect(await screen.findByText('Code inconnu.')).toBeInTheDocument();
    expect(screen.getByLabelText('Code promo')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('affiche « Vérification… » pendant l’appel', async () => {
    let resolve: ((result: CouponResult) => void) | undefined;
    const onApply = vi.fn(
      () =>
        new Promise<CouponResult>((done) => {
          resolve = done;
        }),
    );
    render(<Demo onApply={onApply} />);

    await openAndType('PROMO10');
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }));

    const pending = screen.getByRole('button', { name: 'Vérification…' });
    expect(pending).toBeDisabled();

    resolve?.({ ok: true });
    expect(
      await screen.findByText('PROMO10'),
    ).toBeInTheDocument();
  });

  it('retire un code appliqué', () => {
    const onRemove = vi.fn();
    render(
      <CouponField
        appliedCode="PROMO10"
        onApply={vi.fn()}
        onRemove={onRemove}
      />,
    );

    expect(screen.getByText('PROMO10')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retirer le code' }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('limite le code à 30 caractères', () => {
    render(<Demo onApply={vi.fn().mockResolvedValue({ ok: true })} />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Vous avez un code promo ?' }),
    );
    const input = screen.getByLabelText('Code promo');
    fireEvent.change(input, { target: { value: 'a'.repeat(50) } });
    expect(input).toHaveValue('A'.repeat(30));
  });
});
