'use client';

// Scan d'un code-barres avec le BarcodeDetector du navigateur et la caméra
// arrière. Le bouton n'apparaît que si le navigateur sait le faire. Aucune
// image ne quitte l'appareil.
import { Button } from '@la-sirene/ui/button';
import { Sheet } from '@la-sirene/ui/sheet';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

interface Detector {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
}
type DetectorClass = new (options: { formats: string[] }) => Detector;

const FORMATS = ['ean_13', 'ean_8', 'code_128'];
const PERIOD_MS = 300;
/** Le même code tenu devant la caméra ne compte qu'une fois. */
const REPEAT_MS = 2000;

const detectorClass = () =>
  (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector;

const supported = () =>
  Boolean(detectorClass() && navigator.mediaDevices?.getUserMedia);

function Camera({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const report = useRef(onCode);

  useEffect(() => {
    report.current = onCode;
  }, [onCode]);

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = { code: '', at: 0 };

    async function start() {
      const Detector = detectorClass()!;
      const detector = new Detector({ formats: FORMATS });
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      const element = video.current;
      if (stopped || !element) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      element.srcObject = stream;
      await element.play();

      const read = async () => {
        if (stopped) {
          return;
        }
        // Une image illisible n'arrête pas le scan.
        const codes = await detector.detect(element).catch(() => []);
        const code = codes[0]?.rawValue;
        const now = Date.now();
        if (code && (code !== last.code || now - last.at > REPEAT_MS)) {
          report.current(code);
        }
        if (code) {
          last = { code, at: now };
        }
        timer = setTimeout(() => void read(), PERIOD_MS);
      };
      void read();
    }

    start().catch(() => {
      setError(
        'Caméra indisponible. Autorisez-la dans le navigateur, ou cherchez le produit.',
      );
    });
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  return error ? (
    <p role="alert" className="text-brand-orange-dark">
      {error}
    </p>
  ) : (
    <video
      ref={video}
      muted
      playsInline
      aria-label="Aperçu de la caméra"
      className="aspect-video w-full rounded-ui bg-ink object-cover"
    />
  );
}

export function Scanner({
  onCode,
  feedback,
}: {
  onCode: (code: string) => void;
  /** Dernier résultat, affiché sous l'image. */
  feedback?: string | null;
}) {
  // Faux au rendu serveur : le bouton n'apparaît qu'une fois sûr.
  const available = useSyncExternalStore(
    () => () => {},
    supported,
    () => false,
  );
  const [open, setOpen] = useState(false);

  if (!available) {
    return null;
  }
  return (
    <>
      <Button variant="secondary" fullWidth onClick={() => setOpen(true)}>
        Scanner
      </Button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Scanner un code-barres"
      >
        {open && <Camera onCode={onCode} />}
        <p role="status" className="min-h-6 font-semibold">
          {feedback}
        </p>
        <Button fullWidth onClick={() => setOpen(false)}>
          Terminer
        </Button>
      </Sheet>
    </>
  );
}
