import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { ApiError } from '../lib/api';
import { ImageUploader, type UploadFiles } from './image-uploader';

const photo = new File(['x'], 'IMG_0001.jpg', { type: 'image/jpeg' });

function choose(container: HTMLElement, files = [photo]) {
  const input = container.querySelector('input[type="file"]')!;
  fireEvent.change(input, { target: { files } });
  return input;
}

// jsdom ne crée pas d'adresses « blob: » pour ses propres fichiers.
beforeAll(() => {
  URL.createObjectURL = () => 'blob:apercu';
  URL.revokeObjectURL = () => {};
});

describe('ImageUploader', () => {
  afterEach(cleanup);

  it('ouvre appareil photo ou galerie', () => {
    const { container } = render(<ImageUploader upload={vi.fn()} />);
    const input = container.querySelector('input[type="file"]')!;
    expect(input.getAttribute('accept')).toBe('image/*');
    expect(input.hasAttribute('capture')).toBe(false);
    expect(
      screen.getByRole('button', { name: 'Ajouter une photo' }),
    ).toBeDefined();
  });

  it('envoie la photo et montre la progression', async () => {
    let finish = () => {};
    const upload = vi.fn<UploadFiles>((_files, onProgress) => {
      onProgress(40);
      return new Promise<void>((resolve) => (finish = resolve));
    });
    const { container } = render(<ImageUploader upload={upload} />);
    choose(container);

    const bar = await screen.findByRole('progressbar');
    expect(screen.getByRole('img', { name: 'Aperçu 1' })).toBeDefined();
    await waitFor(() => expect(bar.getAttribute('value')).toBe('40'));
    expect(upload.mock.calls[0][0]).toEqual([photo]);
    finish();
    await waitFor(() => expect(screen.queryByRole('progressbar')).toBeNull());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('affiche l’erreur de l’API sous le champ, puis réessaie', async () => {
    const upload = vi
      .fn<UploadFiles>()
      .mockRejectedValueOnce(
        new ApiError('invalid', 'x', 400, {
          file: 'Format non accepté : JPEG, PNG ou WebP',
        }),
      )
      .mockResolvedValueOnce(undefined);
    const { container } = render(<ImageUploader upload={upload} />);
    choose(container);

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Format non accepté : JPEG, PNG ou WebP',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(upload).toHaveBeenCalledTimes(2);
    expect(upload.mock.calls[1][0]).toEqual([photo]);
  });

  it('signale une coupure réseau', async () => {
    const upload = vi
      .fn<UploadFiles>()
      .mockRejectedValue(new ApiError('network'));
    const { container } = render(<ImageUploader upload={upload} />);
    choose(container);
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Vérifiez votre réseau',
    );
  });
});
