import { fitWithin, resizeImage } from './resize-image';

describe('redimensionnement avant envoi', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    [4000, 3000, 2000, 1500],
    [3000, 4000, 1500, 2000],
    [800, 600, 800, 600],
  ])('%i × %i devient %i × %i', (w, h, width, height) => {
    expect(fitWithin(w, h)).toEqual({ width, height });
  });

  function fakeBitmap(width: number, height: number) {
    const close = vi.fn();
    vi.stubGlobal('createImageBitmap', async () => ({ width, height, close }));
    return close;
  }

  it('dessine une grande photo à 2000 px', async () => {
    fakeBitmap(4000, 3000);
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage,
    } as unknown as CanvasRenderingContext2D);
    const small = new Blob(['petit']);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) =>
      done(small),
    );

    const file = new Blob(['grand'], { type: 'image/jpeg' });
    expect(await resizeImage(file)).toBe(small);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 2000, 1500);
  });

  it('laisse une petite photo telle quelle', async () => {
    const close = fakeBitmap(1200, 900);
    const file = new Blob(['x'], { type: 'image/png' });
    expect(await resizeImage(file)).toBe(file);
    expect(close).toHaveBeenCalled();
  });

  it('envoie l’original si l’image est illisible', async () => {
    vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('HEIC')));
    const file = new Blob(['x']);
    expect(await resizeImage(file)).toBe(file);
  });
});
