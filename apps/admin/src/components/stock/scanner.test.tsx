import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { Scanner } from './scanner';

// Faux détecteur : renvoie le code que le test « présente » à la caméra.
let shown: string | null = null;
const formats: string[][] = [];

class FakeDetector {
  constructor(options: { formats: string[] }) {
    formats.push(options.formats);
  }

  async detect() {
    return shown ? [{ rawValue: shown }] : [];
  }
}

const stop = vi.fn();
const getUserMedia = vi.fn(async () => ({
  getTracks: () => [{ stop }],
}));

function install() {
  Object.assign(window, { BarcodeDetector: FakeDetector });
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia },
  });
}

describe('Scanner', () => {
  beforeAll(() => {
    // jsdom ne gère ni la lecture vidéo ni <dialog>.
    HTMLMediaElement.prototype.play = async () => {};
    Object.defineProperty(HTMLMediaElement.prototype, 'srcObject', {
      configurable: true,
      set: () => {},
    });
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    };
  });

  beforeEach(() => {
    shown = null;
    formats.length = 0;
    stop.mockClear();
    getUserMedia.mockClear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    delete (window as { BarcodeDetector?: unknown }).BarcodeDetector;
  });

  const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const button = () => screen.queryByRole('button', { name: 'Scanner' });

  it('n’affiche aucun bouton sans BarcodeDetector', () => {
    render(<Scanner onCode={() => {}} />);
    expect(button()).toBeNull();
  });

  it('lit un code avec la caméra arrière, une fois tant qu’il reste', async () => {
    install();
    const onCode = vi.fn();
    render(<Scanner onCode={onCode} />);

    fireEvent.click(button()!);
    await tick(0);
    expect(getUserMedia).toHaveBeenCalledWith({
      video: { facingMode: 'environment' },
      audio: false,
    });
    expect(formats[0]).toContain('ean_13');

    shown = '4006381333931';
    // Le code reste devant la caméra : compté une seule fois.
    await tick(3000);
    expect(onCode).toHaveBeenCalledTimes(1);
    expect(onCode).toHaveBeenCalledWith('4006381333931');

    // Retiré puis présenté à nouveau : compté une seconde fois.
    shown = null;
    await tick(2500);
    shown = '4006381333931';
    await tick(400);
    expect(onCode).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('button', { name: 'Terminer' }));
    await tick(0);
    expect(stop).toHaveBeenCalled();
  });

  it('explique quand la caméra est refusée', async () => {
    install();
    getUserMedia.mockRejectedValueOnce(new Error('NotAllowedError'));
    render(<Scanner onCode={() => {}} />);

    fireEvent.click(button()!);
    await tick(0);
    expect(screen.getByRole('alert').textContent).toContain(
      'Caméra indisponible',
    );
  });
});
