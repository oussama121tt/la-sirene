import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { HeroSlides } from './hero-banner';

afterEach(cleanup);

const photo = (name: string) => ({
  '400': `http://api/hero/${name}-400.webp`,
  '800': `http://api/hero/${name}-800.webp`,
  '1600': `http://api/hero/${name}-1600.webp`,
});

describe('HeroSlides', () => {
  it('propose un bouton pause, visible et assez grand, qui bascule son libellé', () => {
    render(<HeroSlides photos={[photo('a'), photo('b')]} />);
    const button = screen.getByRole('button', {
      name: 'Mettre les photos en pause',
    });
    expect(button).toHaveClass('size-11');
    fireEvent.click(button);
    expect(
      screen.getByRole('button', {
        name: 'Relancer le défilement des photos',
      }),
    ).toBe(button);
  });

  it('cache les photos aux lecteurs d’écran, mais pas le bouton', () => {
    const { container } = render(<HeroSlides photos={[photo('a')]} />);
    const hidden = container.querySelector('[aria-hidden="true"]');
    expect(hidden?.querySelector('button')).toBeNull();
    expect(screen.getByRole('button')).toBeInTheDocument();
  });
});
