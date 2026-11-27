import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { ApiError } from '../lib/api';
import type { ProductImage } from '../lib/images';
import { ProductImagesManager } from './product-images-manager';

// Fausse API en mémoire.
const store = vi.hoisted(() => ({ images: [] as ProductImage[] }));
const fake = vi.hoisted(() => ({
  list: vi.fn(),
  add: vi.fn(),
  reorder: vi.fn(),
  setAlt: vi.fn(),
  remove: vi.fn(),
}));

vi.mock('../lib/images', async (original) => ({
  ...(await original<typeof import('../lib/images')>()),
  productImagesApi: fake,
}));

const make = (id: string): ProductImage => ({
  id,
  alt: `Vue ${id}`,
  position: 0,
  width: 800,
  height: 600,
  urls: { '400': `/media/${id}`, '800': '', '1600': '' },
});

// jsdom ne crée pas d'adresses « blob: » pour ses propres fichiers.
beforeAll(() => {
  URL.createObjectURL = () => 'blob:apercu';
  URL.revokeObjectURL = () => {};
});

describe('ProductImagesManager', () => {
  beforeEach(() => {
    store.images = ['a', 'b', 'c'].map(make);
    vi.resetAllMocks();
    fake.list.mockImplementation(async () => [...store.images]);
    fake.add.mockImplementation(async () => {
      store.images.push(make('d'));
    });
    fake.reorder.mockImplementation(async (_p: string, ids: string[]) => {
      store.images = ids.map((id) => store.images.find((i) => i.id === id)!);
    });
    fake.setAlt.mockImplementation(
      async (_p: string, id: string, alt: string) => {
        store.images = store.images.map((i) =>
          i.id === id ? { ...i, alt } : i,
        );
      },
    );
    fake.remove.mockImplementation(async (_p: string, id: string) => {
      store.images = store.images.filter((i) => i.id !== id);
    });
  });

  afterEach(cleanup);

  async function setup() {
    const view = render(<ProductImagesManager productId="p1" />);
    await screen.findByText('3 / 10 photos');
    return view;
  }

  const order = () =>
    screen
      .getAllByRole('listitem', { name: /^Photo / })
      .map((item) => within(item).getByRole('img').getAttribute('alt'));
  const card = (n: number) =>
    within(screen.getByRole('listitem', { name: `Photo ${n}` }));
  const click = (name: string) =>
    fireEvent.click(screen.getByRole('button', { name }));

  it('affiche les photos en lazy, la première « Principale »', async () => {
    await setup();
    expect(card(1).getByText('Principale')).toBeDefined();
    expect(screen.getAllByText('Principale')).toHaveLength(1);
    const image = card(1).getByRole('img');
    expect(image.getAttribute('loading')).toBe('lazy');
    expect(image.getAttribute('width')).toBe('800');
    expect(image.getAttribute('height')).toBe('600');
    expect(image.getAttribute('src')).toBe('http://localhost:3001/media/a');
  });

  it('ajoute une photo', async () => {
    const { container } = await setup();
    const files = [new File(['x'], 'x.jpg', { type: 'image/jpeg' })];
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files },
    });
    await screen.findByText('4 / 10 photos');
    expect(fake.add).toHaveBeenCalledWith('p1', files, expect.any(Function));
  });

  it('affiche l’erreur d’envoi', async () => {
    fake.add.mockRejectedValue(
      new ApiError('invalid', 'x', 400, {
        file: '10 photos au maximum par produit',
      }),
    );
    const { container } = await setup();
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [new File(['x'], 'x.jpg')] },
    });
    expect((await screen.findByRole('alert')).textContent).toBe(
      '10 photos au maximum par produit',
    );
  });

  it('réordonne avec les flèches', async () => {
    await setup();
    click('Déplacer la photo 1 vers la droite');
    await waitFor(() => expect(order()).toEqual(['Vue b', 'Vue a', 'Vue c']));
    expect(fake.reorder).toHaveBeenCalledWith('p1', ['b', 'a', 'c']);
  });

  it('définit la photo principale', async () => {
    await setup();
    fireEvent.click(
      card(3).getByRole('button', { name: 'Définir comme principale' }),
    );
    await waitFor(() => expect(order()).toEqual(['Vue c', 'Vue a', 'Vue b']));
    expect(
      card(1).queryByRole('button', { name: 'Définir comme principale' }),
    ).toBeNull();
  });

  it('modifie le texte alternatif', async () => {
    await setup();
    fireEvent.change(card(2).getByLabelText('Texte alternatif'), {
      target: { value: '  Vue de côté ' },
    });
    click('Enregistrer le texte');
    await waitFor(() => expect(order()[1]).toBe('Vue de côté'));
    expect(fake.setAlt).toHaveBeenCalledWith('p1', 'b', 'Vue de côté');
  });

  it('supprime seulement après confirmation', async () => {
    await setup();
    click('Supprimer la photo 2');
    expect(fake.remove).not.toHaveBeenCalled();
    click('Confirmer');
    await screen.findByText('2 / 10 photos');
    expect(order()).toEqual(['Vue a', 'Vue c']);
  });

  it('bloque l’ajout à 10 photos', async () => {
    store.images = Array.from({ length: 10 }, (_, i) => make(`${i}`));
    render(<ProductImagesManager productId="p1" />);
    await screen.findByText('10 / 10 photos');
    expect(
      screen
        .getByRole('button', { name: 'Ajouter une photo' })
        .hasAttribute('disabled'),
    ).toBe(true);
  });
});
