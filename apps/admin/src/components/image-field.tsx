'use client';

import { Button } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import { useState, type ReactNode } from 'react';
import { errorMessage } from '../lib/error-message';
import { mediaUrl, type ImageUrls } from '../lib/images';
import { Alert } from './alert';
import { ImageUploader } from './image-uploader';

/**
 * Une image unique (photo de catégorie, logo de marque) : aperçu centré,
 * ajouter, remplacer, supprimer.
 */
export function ImageField({
  legend,
  alt,
  noun,
  emptyText,
  initial,
  upload,
  remove,
  onChange,
  contain = false,
  preview,
  advice,
}: {
  legend: string;
  alt: string;
  /** « la photo » ou « le logo », pour les boutons. */
  noun: { the: string; a: string; keep: string };
  emptyText: string;
  initial: ImageUrls | null;
  upload: (
    file: Blob,
    onProgress: (percent: number) => void,
  ) => Promise<ImageUrls>;
  remove: () => Promise<unknown>;
  onChange: () => void;
  /** Un logo se montre entier ; une photo remplit le carré. */
  contain?: boolean;
  preview?: (src: string) => ReactNode;
  advice?: string;
}) {
  const [urls, setUrls] = useState(initial);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmRemove() {
    setError(null);
    try {
      await remove();
      setUrls(null);
      setConfirming(false);
      onChange();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  return (
    <fieldset>
      <legend className="mx-auto font-semibold">{legend}</legend>
      {/* Aperçu et boutons : même colonne centrée, même largeur. */}
      <div className="mx-auto mt-2 w-full max-w-60 space-y-3">
        {urls ? (
          <>
            <img
              src={mediaUrl(urls['400'])}
              alt={alt}
              width={240}
              height={240}
              loading="lazy"
              className={cn(
                'aspect-square h-auto w-full rounded-ui border border-line bg-white',
                contain ? 'object-contain p-2' : 'object-cover',
              )}
            />
            {preview?.(mediaUrl(urls['400']))}
          </>
        ) : (
          <p className="flex aspect-square w-full items-center justify-center rounded-ui border border-dashed border-line text-sm text-stock-order">
            {emptyText}
          </p>
        )}
        <ImageUploader
          label={urls ? `Remplacer ${noun.the}` : `Ajouter ${noun.a}`}
          upload={async ([file], onProgress) => {
            setUrls(await upload(file, onProgress));
            setConfirming(false);
            onChange();
          }}
        />
        {error && <Alert>{error}</Alert>}
        {urls &&
          (confirming ? (
            <div className="space-y-2">
              <Button
                variant="destructiveSolid"
                fullWidth
                onClick={() => void confirmRemove()}
              >
                Confirmer la suppression
              </Button>
              <Button
                variant="secondary"
                fullWidth
                onClick={() => setConfirming(false)}
              >
                {noun.keep}
              </Button>
            </div>
          ) : (
            <Button
              variant="destructive"
              fullWidth
              onClick={() => setConfirming(true)}
            >
              Supprimer {noun.the}
            </Button>
          ))}
      </div>
      {advice && (
        <p className="mt-2 text-center text-sm text-stock-order">{advice}</p>
      )}
    </fieldset>
  );
}
