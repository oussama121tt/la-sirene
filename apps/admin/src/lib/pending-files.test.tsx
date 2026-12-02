import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sendPending, usePendingFiles } from './pending-files';

const file = (name: string) => new File(['x'], name, { type: 'image/jpeg' });

describe('images choisies avant l’enregistrement', () => {
  beforeEach(() => {
    // jsdom ne fabrique pas d'aperçu : on en simule un.
    URL.createObjectURL = vi.fn(() => 'blob:aperçu');
    URL.revokeObjectURL = vi.fn();
  });

  it('garde l’ordre choisi, limite le nombre et permet de retirer', () => {
    const { result } = renderHook(() => usePendingFiles(3));
    act(() => result.current.add([file('a'), file('b'), file('c'), file('d')]));
    expect(result.current.files.map((f) => f.file.name)).toEqual([
      'a',
      'b',
      'c',
    ]);

    act(() => result.current.move(2, 0));
    expect(result.current.files.map((f) => f.file.name)).toEqual([
      'c',
      'a',
      'b',
    ]);

    act(() => result.current.remove(result.current.files[1].id));
    expect(result.current.files.map((f) => f.file.name)).toEqual(['c', 'b']);
  });

  it('une image unique remplace la précédente', () => {
    const { result } = renderHook(() => usePendingFiles(1));
    act(() => result.current.replace(file('logo1')));
    act(() => result.current.replace(file('logo2')));
    expect(result.current.files.map((f) => f.file.name)).toEqual(['logo2']);
    act(() => result.current.replace(null));
    expect(result.current.files).toEqual([]);
  });

  it('envoie dans l’ordre, marque l’échec et reprend sans renvoyer le reste', async () => {
    const { result } = renderHook(() => usePendingFiles(5));
    act(() => result.current.add([file('a'), file('b'), file('c')]));
    const sent: string[] = [];
    let failOnce = true;
    const send = vi.fn(async (blob: Blob) => {
      const name = (blob as File).name;
      if (name === 'b' && failOnce) {
        failOnce = false;
        throw new Error('panne');
      }
      sent.push(name);
    });

    let all = true;
    await act(async () => {
      all = await sendPending(
        result.current.files,
        send,
        result.current.update,
      );
    });
    expect(all).toBe(false);
    expect(sent).toEqual(['a', 'c']);
    expect(result.current.files.map((f) => f.status)).toEqual([
      'done',
      'error',
      'done',
    ]);

    await act(async () => {
      all = await sendPending(
        result.current.files,
        send,
        result.current.update,
      );
    });
    expect(all).toBe(true);
    // Seule la photo en échec est renvoyée.
    expect(sent).toEqual(['a', 'c', 'b']);
  });
});
