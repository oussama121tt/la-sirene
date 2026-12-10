import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HeroPhotos } from './hero-photos';

const { list } = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('../lib/images', async (original) => ({
  ...(await original<typeof import('../lib/images')>()),
  heroImagesApi: { list, set: vi.fn(), remove: vi.fn() },
}));

const URLS = {
  '400': '/media/hero/a-400.webp',
  '800': '/media/hero/a-800.webp',
  '1600': '/media/hero/a-1600.webp',
};

describe('HeroPhotos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    list.mockResolvedValue([
      { slot: 1, imageUrl: URLS },
      { slot: 2, imageUrl: null },
      { slot: 3, imageUrl: null },
    ]);
  });

  it('montre les trois emplacements, remplis ou vides', async () => {
    render(<HeroPhotos />);
    const first = await screen.findByRole('group', { name: 'Photo 1' });
    expect(
      within(first).getByRole('img', {
        name: 'Photo 1 actuelle de la bannière',
      }),
    ).toHaveAttribute('src', expect.stringContaining('a-800.webp'));
    expect(within(first).getByText('Remplacer la photo')).toBeInTheDocument();

    for (const name of ['Photo 2', 'Photo 3']) {
      const group = screen.getByRole('group', { name });
      expect(within(group).getByText('Aucune photo.')).toBeInTheDocument();
      expect(within(group).getByText('Ajouter une photo')).toBeInTheDocument();
    }
  });

  it('affiche une erreur si la liste ne se charge pas', async () => {
    list.mockRejectedValue(new Error('réseau'));
    render(<HeroPhotos />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
