import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ImageGallery } from './ImageGallery';
import type { ProductImage } from './types';

// jsdom ne sait pas ouvrir un <dialog> : on reproduit l'essentiel.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    if (this.hasAttribute('open')) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    }
  };
});

afterEach(cleanup);

const image = (n: number): ProductImage => ({
  urls: {
    '400': `/images/${n}-400.jpg`,
    '800': `/images/${n}-800.jpg`,
    '1600': `/images/${n}-1600.jpg`,
  },
  alt: `Photo ${n}`,
  width: 800,
  height: 800,
});

const IMAGES = [image(1), image(2), image(3), image(4)];

describe('ImageGallery', () => {
  it('affiche toutes les images, la première sans attendre', () => {
    render(<ImageGallery images={IMAGES} productName="Canne" />);
    const images = screen.getAllByRole('img');
    expect(images).toHaveLength(4);
    expect(images[0]).toHaveAttribute('loading', 'eager');
    expect(images[0]).toHaveAttribute('fetchpriority', 'high');
    expect(images[1]).toHaveAttribute('loading', 'lazy');
  });

  it('ouvre la visionneuse, avance et se ferme', () => {
    render(<ImageGallery images={IMAGES} productName="Canne" />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Agrandir l’image 1 sur 4' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Images de Canne' });
    expect(dialog).toHaveProperty('open', true);
    expect(screen.getByText('1 / 4')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    expect(screen.getByText('2 / 4')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('suit les flèches du clavier et se ferme hors de l’image', () => {
    render(<ImageGallery images={IMAGES} productName="Canne" />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Agrandir l’image 1 sur 4' }),
    );
    const dialog = screen.getByRole('dialog');
    fireEvent.keyDown(dialog, { key: 'ArrowLeft' });
    expect(screen.getByText('4 / 4')).toBeInTheDocument();
    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    expect(screen.getByText('1 / 4')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('lightbox-stage'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('rend le focus à l’image d’origine', () => {
    render(<ImageGallery images={IMAGES} productName="Canne" />);
    const trigger = screen.getByRole('button', {
      name: 'Agrandir l’image 2 sur 4',
    });
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(trigger).toHaveFocus();
  });

  it('se ferme avec Échap', () => {
    render(<ImageGallery images={IMAGES} productName="Canne" />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Agrandir l’image 1 sur 4' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Images de Canne' });
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('propose des miniatures', () => {
    render(<ImageGallery images={IMAGES} productName="Canne" />);
    expect(
      screen.getByRole('button', { name: 'Voir l’image 3 sur 4' }),
    ).toBeInTheDocument();
  });

  it('reste simple avec une seule image', () => {
    render(<ImageGallery images={[image(1)]} productName="Canne" />);
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Précédent' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Suivant' })).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Voir l’image/ }),
    ).toBeNull();
  });

  it('affiche le visuel vide sans image', () => {
    const { container } = render(
      <ImageGallery images={[]} productName="Canne" />,
    );
    expect(screen.queryByRole('img')).toBeNull();
    expect(container.querySelector('svg')).not.toBeNull();
  });
});
