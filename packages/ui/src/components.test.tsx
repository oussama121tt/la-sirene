import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AvailabilityBadge } from './badge';
import { Button } from './button';
import { Input } from './input';

afterEach(cleanup);

describe('Button', () => {
  it.each([
    ['primary', 'bg-brand-navy'],
    ['promo', 'bg-brand-orange-dark'],
    ['secondary', 'border-brand-navy'],
    ['ghost', 'text-brand-navy'],
    ['destructive', 'text-brand-orange-dark'],
    ['destructiveSolid', 'bg-brand-orange-dark'],
  ] as const)('variante %s', (variant, expected) => {
    render(<Button variant={variant}>Action</Button>);
    expect(screen.getByRole('button')).toHaveClass(expected, 'min-h-11');
  });

  it('est de type « button » par défaut', () => {
    render(<Button>Action</Button>);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });

  it('désactivé : ne réagit pas au clic', () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Action
      </Button>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button')).toBeDisabled();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('en chargement : désactivé et signalé occupé', () => {
    render(<Button loading>Envoyer</Button>);
    const button = screen.getByRole('button', { name: 'Envoyer' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button.querySelector('.animate-spin')).not.toBeNull();
  });
});

describe('AvailabilityBadge', () => {
  it.each([
    ['IN_STOCK', 'En stock', 'bg-stock-available'],
    ['INCOMING', 'En arrivage', 'bg-stock-incoming'],
    ['ON_ORDER', 'Sur commande', 'bg-stock-order'],
  ] as const)('%s', (availability, label, color) => {
    render(<AvailabilityBadge availability={availability} />);
    expect(screen.getByText(label)).toHaveClass(color);
  });
});

describe('Input', () => {
  it('a un texte de 16 px et une hauteur de 44 px', () => {
    render(<Input aria-label="Nom" />);
    expect(screen.getByRole('textbox')).toHaveClass('text-base', 'min-h-11');
  });
});
