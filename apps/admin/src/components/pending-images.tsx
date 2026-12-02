'use client';

import { Badge } from '@la-sirene/ui/badge';
import { Button } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import { useRef } from 'react';
import type { PendingFile } from '../lib/pending-files';

const STATUS = {
  waiting: 'En attente d’enregistrement',
  sending: 'Envoi en cours…',
  done: 'Envoyée',
  error: 'Échec de l’envoi',
} as const;

function FilePicker({
  label,
  multiple,
  disabled,
  onPick,
}: {
  label: string;
  multiple: boolean;
  disabled?: boolean;
  onPick: (files: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      {/* Sans « capture » : le téléphone propose appareil photo ou galerie. */}
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const selected = Array.from(event.target.files ?? []);
          // Permet de reprendre le même fichier ensuite.
          event.target.value = '';
          if (selected.length) {
            onPick(selected);
          }
        }}
      />
      <Button
        variant="secondary"
        fullWidth
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        {label}
      </Button>
    </>
  );
}

function Status({ file }: { file: PendingFile }) {
  const failed = file.status === 'error';
  return (
    <p
      className={cn(
        'text-sm',
        failed ? 'text-brand-orange-dark' : 'text-stock-order',
      )}
      role={failed ? 'alert' : undefined}
    >
      {STATUS[file.status]}
      {file.error ? ` : ${file.error}` : ''}
    </p>
  );
}

/** Photos d'un produit à créer : aperçu, ordre, retrait, nouvel essai. */
export function PendingPhotos({
  files,
  max,
  onAdd,
  onRemove,
  onMove,
  onRetry,
}: {
  files: PendingFile[];
  max: number;
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  onMove: (from: number, to: number) => void;
  /** Présent une fois le produit créé : plus de changement d'ordre. */
  onRetry?: (file: PendingFile) => void;
}) {
  const sending = files.some((file) => file.status === 'sending');
  const locked = Boolean(onRetry);
  return (
    <div className="space-y-3">
      <p role="status" className="font-semibold">
        {files.length} / {max} photos
      </p>
      <p className="text-sm text-stock-order">
        {locked
          ? 'Le produit est créé : les photos qui manquent peuvent être renvoyées.'
          : 'Elles seront envoyées dès l’enregistrement, dans cet ordre. La première est la principale.'}
      </p>
      {!locked && (
        <FilePicker
          label="Ajouter des photos"
          multiple
          disabled={files.length >= max}
          onPick={onAdd}
        />
      )}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] items-start gap-3">
        {files.map((item, index) => (
          <li
            key={item.id}
            aria-label={`Photo ${index + 1}`}
            className="min-w-0 space-y-2 rounded-ui border border-line bg-white p-2"
          >
            {item.url && (
              <img
                src={item.url}
                alt={`Aperçu de la photo ${index + 1}`}
                width={160}
                height={160}
                className="aspect-square h-auto w-full rounded-ui object-cover"
              />
            )}
            {index === 0 && <Badge>Principale</Badge>}
            <Status file={item} />
            {item.status === 'error' && onRetry && (
              <Button
                variant="secondary"
                fullWidth
                disabled={sending}
                aria-label={`Réessayer la photo ${index + 1}`}
                onClick={() => onRetry(item)}
              >
                Réessayer
              </Button>
            )}
            {!locked && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    aria-label={`Déplacer la photo ${index + 1} vers la gauche`}
                    disabled={index === 0}
                    onClick={() => onMove(index, index - 1)}
                  >
                    <span aria-hidden="true">←</span>
                  </Button>
                  <Button
                    variant="secondary"
                    aria-label={`Déplacer la photo ${index + 1} vers la droite`}
                    disabled={index === files.length - 1}
                    onClick={() => onMove(index, index + 1)}
                  >
                    <span aria-hidden="true">→</span>
                  </Button>
                </div>
                <Button
                  variant="destructive"
                  fullWidth
                  aria-label={`Retirer la photo ${index + 1}`}
                  onClick={() => onRemove(item.id)}
                >
                  Retirer
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Une image unique à créer (logo, photo de catégorie), aperçu centré. */
export function PendingImage({
  legend,
  noun,
  emptyText,
  file,
  onPick,
  onRemove,
  contain = false,
  advice,
}: {
  legend: string;
  noun: { the: string; a: string };
  emptyText: string;
  file: PendingFile | null;
  onPick: (file: File) => void;
  onRemove: () => void;
  contain?: boolean;
  advice?: string;
}) {
  return (
    <fieldset>
      <legend className="mx-auto font-semibold">{legend}</legend>
      <div className="mx-auto mt-2 w-full max-w-60 space-y-3">
        {file?.url ? (
          <img
            src={file.url}
            alt={`Aperçu ${noun.the}`}
            width={240}
            height={240}
            className={cn(
              'aspect-square h-auto w-full rounded-ui border border-line bg-white',
              contain ? 'object-contain p-2' : 'object-cover',
            )}
          />
        ) : (
          <p className="flex aspect-square w-full items-center justify-center rounded-ui border border-dashed border-line text-sm text-stock-order">
            {emptyText}
          </p>
        )}
        {file && <Status file={file} />}
        <FilePicker
          label={file ? `Remplacer ${noun.the}` : `Ajouter ${noun.a}`}
          multiple={false}
          onPick={([picked]) => onPick(picked)}
        />
        {file && (
          <Button variant="destructive" fullWidth onClick={onRemove}>
            Retirer {noun.the}
          </Button>
        )}
      </div>
      {advice && (
        <p className="mt-2 text-center text-sm text-stock-order">{advice}</p>
      )}
    </fieldset>
  );
}
