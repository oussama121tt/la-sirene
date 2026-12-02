'use client';

// Images choisies avant l'enregistrement : gardées dans le navigateur avec
// leur aperçu, puis envoyées juste après la création, dans l'ordre choisi.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from './api';
import { errorMessage } from './error-message';
import { resizeImage } from './resize-image';

export interface PendingFile {
  id: string;
  file: File;
  /** Aperçu local. */
  url: string;
  status: 'waiting' | 'sending' | 'done' | 'error';
  error?: string;
}

let counter = 0;
const preview = (file: File) =>
  typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : '';
const release = (url: string) => {
  if (url && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(url);
  }
};
const entry = (file: File): PendingFile => ({
  id: `pending-${++counter}`,
  file,
  url: preview(file),
  status: 'waiting',
});

export function usePendingFiles(max: number) {
  const [files, setFiles] = useState<PendingFile[]>([]);
  const latest = useRef(files);
  latest.current = files;

  // Aperçus libérés quand le formulaire disparaît.
  useEffect(
    () => () => {
      for (const { url } of latest.current) {
        release(url);
      }
    },
    [],
  );

  const add = useCallback(
    (selected: File[]) =>
      setFiles((current) => [
        ...current,
        ...selected.slice(0, Math.max(0, max - current.length)).map(entry),
      ]),
    [max],
  );

  const remove = useCallback(
    (id: string) =>
      setFiles((current) => {
        release(current.find((item) => item.id === id)?.url ?? '');
        return current.filter((item) => item.id !== id);
      }),
    [],
  );

  const move = useCallback(
    (from: number, to: number) =>
      setFiles((current) => {
        const next = [...current];
        next.splice(to, 0, ...next.splice(from, 1));
        return next;
      }),
    [],
  );

  const update = useCallback(
    (id: string, patch: Partial<PendingFile>) =>
      setFiles((current) =>
        current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      ),
    [],
  );

  /** Remplace tout : une image unique (logo, photo de catégorie). */
  const replace = useCallback(
    (file: File | null) =>
      setFiles((current) => {
        for (const { url } of current) {
          release(url);
        }
        return file ? [entry(file)] : [];
      }),
    [],
  );

  return { files, add, remove, move, update, replace };
}

export function uploadMessage(cause: unknown): string {
  if (cause instanceof ApiError) {
    const text = cause.errors?.file ?? cause.errors?.files;
    if (text) {
      return text;
    }
    if (cause.kind === 'invalid') {
      return cause.message;
    }
  }
  return errorMessage(cause);
}

/**
 * Envoie les fichiers un par un, dans l'ordre. Un échec marque le fichier en
 * erreur et n'arrête pas les suivants. Renvoie vrai si tout est parti.
 */
export async function sendPending(
  files: PendingFile[],
  send: (blob: Blob) => Promise<unknown>,
  update: (id: string, patch: Partial<PendingFile>) => void,
): Promise<boolean> {
  let allSent = true;
  for (const item of files) {
    if (item.status === 'done') {
      continue;
    }
    update(item.id, { status: 'sending', error: undefined });
    try {
      await send(await resizeImage(item.file));
      update(item.id, { status: 'done' });
    } catch (cause) {
      allSent = false;
      update(item.id, { status: 'error', error: uploadMessage(cause) });
    }
  }
  return allSent;
}
