'use client';

// Photos d'un produit. Servira dans le formulaire produit.
import { Badge } from '@la-sirene/ui/badge';
import { Button } from '@la-sirene/ui/button';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../lib/api';
import { errorMessage } from '../lib/error-message';
import {
  MAX_PRODUCT_IMAGES,
  mediaUrl,
  productImagesApi,
  type ProductImage,
} from '../lib/images';
import { Alert } from './alert';
import { AutoTextarea } from './auto-textarea';
import { ImageUploader } from './image-uploader';

function PhotoCard({
  image,
  index,
  count,
  onMove,
  onSaveAlt,
  onRemove,
}: {
  image: ProductImage;
  index: number;
  count: number;
  onMove: (to: number) => void;
  onSaveAlt: (alt: string) => void;
  onRemove: () => void;
}) {
  const [alt, setAlt] = useState(image.alt);
  const [confirming, setConfirming] = useState(false);
  const number = index + 1;

  return (
    <li
      aria-label={`Photo ${number}`}
      className="min-w-0 space-y-2 rounded-ui border border-line bg-white p-2"
    >
      <img
        src={mediaUrl(image.urls['400'])}
        alt={image.alt}
        width={image.width}
        height={image.height}
        loading="lazy"
        className="aspect-square h-auto w-full rounded-ui object-cover"
      />
      {index === 0 && <Badge>Principale</Badge>}
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="secondary"
          aria-label={`Déplacer la photo ${number} vers la gauche`}
          disabled={index === 0}
          onClick={() => onMove(index - 1)}
        >
          <span aria-hidden="true">←</span>
        </Button>
        <Button
          variant="secondary"
          aria-label={`Déplacer la photo ${number} vers la droite`}
          disabled={index === count - 1}
          onClick={() => onMove(index + 1)}
        >
          <span aria-hidden="true">→</span>
        </Button>
      </div>
      {index > 0 && (
        <Button variant="secondary" fullWidth onClick={() => onMove(0)}>
          Définir comme principale
        </Button>
      )}
      <div className="space-y-1">
        <label htmlFor={`alt-${image.id}`} className="block text-sm">
          Texte alternatif
        </label>
        <AutoTextarea
          id={`alt-${image.id}`}
          value={alt}
          maxLength={160}
          onValueChange={setAlt}
        />
        {alt.trim() !== image.alt && alt.trim() !== '' && (
          <Button variant="secondary" fullWidth onClick={() => onSaveAlt(alt)}>
            Enregistrer le texte
          </Button>
        )}
      </div>
      {confirming ? (
        <div className="space-y-2">
          <Button variant="destructiveSolid" fullWidth onClick={onRemove}>
            Confirmer
          </Button>
          <Button
            variant="secondary"
            fullWidth
            onClick={() => setConfirming(false)}
          >
            Annuler
          </Button>
        </div>
      ) : (
        <Button
          variant="destructive"
          fullWidth
          aria-label={`Supprimer la photo ${number}`}
          onClick={() => setConfirming(true)}
        >
          Supprimer
        </Button>
      )}
    </li>
  );
}

export function ProductImagesManager({
  productId,
  initial,
  onChange,
}: {
  productId: string;
  /** Déjà reçues avec la fiche : pas de seconde requête. */
  initial?: ProductImage[];
  onChange?: (images: ProductImage[]) => void;
}) {
  const [images, setImages] = useState<ProductImage[] | null>(initial ?? null);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  const report = (cause: unknown) =>
    setError(
      cause instanceof ApiError && cause.kind === 'invalid'
        ? cause.message
        : errorMessage(cause),
    );

  const load = useCallback(async () => {
    try {
      const list = await productImagesApi.list(productId);
      setImages(list);
      onChange?.(list);
    } catch (cause) {
      report(cause);
    }
  }, [productId, onChange]);

  const preloaded = initial !== undefined;
  useEffect(() => {
    if (!preloaded) {
      void load();
    }
  }, [load, preloaded]);

  /** Une action à la fois, puis relecture depuis le serveur. */
  async function run(action: () => Promise<unknown>) {
    if (busy.current) {
      return;
    }
    busy.current = true;
    setError(null);
    try {
      await action();
    } catch (cause) {
      report(cause);
    }
    await load();
    busy.current = false;
  }

  if (!images) {
    return error ? <Alert>{error}</Alert> : <p role="status">Chargement…</p>;
  }

  function move(from: number, to: number) {
    const ids = images!.map((image) => image.id);
    const [id] = ids.splice(from, 1);
    ids.splice(to, 0, id);
    void run(() => productImagesApi.reorder(productId, ids));
  }

  const full = images.length >= MAX_PRODUCT_IMAGES;

  return (
    <div className="space-y-3">
      <p role="status" className="font-semibold">
        {images.length} / {MAX_PRODUCT_IMAGES} photos
      </p>
      <ImageUploader
        multiple
        disabled={full}
        upload={async (files, onProgress) => {
          await productImagesApi.add(productId, files, onProgress);
          await load();
        }}
      />
      {error && <Alert>{error}</Alert>}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] items-start gap-3">
        {images.map((image, index) => (
          <PhotoCard
            // La clé suit le texte enregistré : le champ se resynchronise.
            key={`${image.id}-${image.alt}`}
            image={image}
            index={index}
            count={images.length}
            onMove={(to) => move(index, to)}
            onSaveAlt={(alt) =>
              void run(() =>
                productImagesApi.setAlt(productId, image.id, alt.trim()),
              )
            }
            onRemove={() =>
              void run(() => productImagesApi.remove(productId, image.id))
            }
          />
        ))}
      </ul>
    </div>
  );
}
