// Fichiers Excel : téléchargements, envoi et import.
import { api, ApiError, DATA_CHANGED, upload } from './api';

// Même adresse que l'admin : /api est relayé vers l'API (next.config.ts).
const API_URL = '';
// La génération d'un gros fichier peut prendre du temps.
const DOWNLOAD_TIMEOUT_MS = 120_000;
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

/** Télécharge un fichier de l'API et le propose à l'enregistrement. */
export async function download(path: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      credentials: 'include',
      cache: 'no-store',
      signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
    });
  } catch {
    throw new ApiError('network');
  }
  if (!response.ok) {
    if (response.status === 401) {
      window.location.replace('/login');
    }
    const body = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new ApiError(
      response.status === 429
        ? 'rate-limited'
        : response.status === 403
          ? 'forbidden'
          : response.status < 500
            ? 'invalid'
            : 'server',
      body?.message,
      response.status,
    );
  }
  const name =
    /filename="([^"]+)"/.exec(
      response.headers.get('Content-Disposition') ?? '',
    )?.[1] ?? 'la-sirene.xlsx';
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Laisse au navigateur le temps de lire le fichier.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export interface Counts {
  rows: number;
  productsToCreate: number;
  productsToUpdate: number;
  variantsToCreate: number;
  variantsToUpdate: number;
  stockChanges: number;
  errors: number;
}

export interface ImportError {
  sheet: string;
  line: number;
  column: string;
  message: string;
}

export interface Preview {
  previewId: string;
  expiresAt: string;
  fileName: string;
  counts: Counts;
  errors: ImportError[];
}

export interface ImportJob {
  id: string;
  createdAt: string;
  userName: string;
  fileName: string;
  status: 'PREVIEWED' | 'APPLIED' | 'EXPIRED';
  counts: Counts;
  result: {
    reference: string;
    created: number;
    updated: number;
    stockMovements: number;
  } | null;
}

const ROOT = '/api/admin/imports';

function form(file: File): FormData {
  const data = new FormData();
  data.append('file', file, file.name);
  return data;
}

export const importsApi = {
  history: () => api<ImportJob[]>(ROOT),
  template: (familyId: string) =>
    download(`${ROOT}/template?familyId=${encodeURIComponent(familyId)}`),
  preview: (file: File, onProgress?: (percent: number) => void) =>
    upload<Preview>(`${ROOT}/preview`, 'POST', form(file), onProgress),
  /** Le même fichier est renvoyé : l'API vérifie son empreinte. */
  confirm: async (id: string, file: File, updateStock: boolean) => {
    const job = await upload<ImportJob>(
      `${ROOT}/${encodeURIComponent(id)}/confirm?updateStock=${updateStock}`,
      'POST',
      form(file),
    );
    // La cloche et les listes relisent leurs données.
    window.dispatchEvent(new Event(DATA_CHANGED));
    return job;
  },
  errorsFile: (id: string) =>
    download(`${ROOT}/${encodeURIComponent(id)}/errors.xlsx`),
};
