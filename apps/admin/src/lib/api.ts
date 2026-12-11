// Seul point d'accès à l'API : cookies, jeton CSRF et erreurs.
// Même adresse que l'admin : /api est relayé vers l'API (next.config.ts). Le
// cookie de session reste ainsi celui du site, quelle que soit son adresse.
const API_URL = '';
const TIMEOUT_MS = 10_000;
const UPLOAD_TIMEOUT_MS = 120_000;
const CSRF_PATH = '/api/admin/auth/csrf';

export type ApiErrorKind =
  | 'unauthorized'
  | 'forbidden'
  | 'rate-limited'
  | 'invalid'
  | 'network'
  | 'server';

export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    message: string = kind,
    readonly status?: number,
    /** Messages par champ de formulaire. */
    readonly errors?: Record<string, string>,
    /** « STALE » : quelqu'un d'autre a modifié entre-temps. */
    readonly code?: string,
    /** Manques qui empêchent une publication. */
    readonly details?: { code: string; message: string }[],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface Options {
  method?: Method;
  body?: unknown;
  /** Sur un 401, renvoyer vers /login. Faux pour la connexion elle-même. */
  redirectOn401?: boolean;
  headers?: Record<string, string>;
}

/** Émis après une écriture sur le stock, les produits ou les notifications. */
export const DATA_CHANGED = 'admin:data-changed';
const WATCHED =
  /^\/api\/admin\/(stock|products|notifications|orders|coupons)(\/|\?|$)/;

// Le jeton reste en mémoire : /csrf est limité à 5 requêtes par minute.
let csrfToken: Promise<string> | null = null;

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: 'include',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ApiError('network');
  }
}

async function toError(response: Response): Promise<ApiError> {
  const { status } = response;
  const body: unknown = await response.json().catch(() => null);
  const {
    message: raw,
    errors,
    code,
    details,
  } = (body ?? {}) as {
    message?: unknown;
    errors?: Record<string, string>;
    code?: string;
    details?: { code: string; message: string }[];
  };
  const message = typeof raw === 'string' ? raw : undefined;
  const kind: ApiErrorKind =
    status === 401
      ? 'unauthorized'
      : status === 403
        ? 'forbidden'
        : status === 429
          ? 'rate-limited'
          : status < 500
            ? 'invalid'
            : 'server';
  return new ApiError(kind, message, status, errors, code, details);
}

function getCsrfToken(): Promise<string> {
  csrfToken ??= (async () => {
    const response = await send(CSRF_PATH, { method: 'GET' });
    if (!response.ok) {
      throw await toError(response);
    }
    const data = (await response.json()) as { csrfToken: string };
    return data.csrfToken;
  })().catch((error: unknown) => {
    csrfToken = null;
    throw error;
  });
  return csrfToken;
}

export async function api<T = void>(
  path: string,
  { method = 'GET', body, redirectOn401 = true, ...options }: Options = {},
): Promise<T> {
  const attempt = async () => {
    const headers: Record<string, string> = { ...options.headers };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (method !== 'GET') {
      headers['X-CSRF-Token'] = await getCsrfToken();
    }
    return send(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  };

  let response = await attempt();
  // Jeton périmé (autre onglet, cookie expiré) : un seul nouvel essai.
  if (response.status === 403 && method !== 'GET') {
    csrfToken = null;
    response = await attempt();
  }
  const value = await result<T>(response, redirectOn401);
  if (method !== 'GET' && WATCHED.test(path)) {
    window.dispatchEvent(new Event(DATA_CHANGED));
  }
  return value;
}

async function result<T>(
  response: Response,
  redirectOn401: boolean,
): Promise<T> {
  if (!response.ok) {
    if (response.status === 401 && redirectOn401) {
      window.location.replace('/login');
    }
    throw await toError(response);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

function sendForm(
  path: string,
  method: Method,
  body: FormData,
  token: string,
  onProgress?: (percent: number) => void,
): Promise<Response> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(method, `${API_URL}${path}`);
    request.withCredentials = true;
    // Un envoi d'images sur réseau mobile peut être long.
    request.timeout = UPLOAD_TIMEOUT_MS;
    request.setRequestHeader('X-CSRF-Token', token);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress?.(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onload = () =>
      resolve(
        new Response(request.status === 204 ? null : request.responseText, {
          status: request.status,
        }),
      );
    request.onerror = request.ontimeout = () => reject(new ApiError('network'));
    request.send(body);
  });
}

/** Envoi de fichiers : mêmes cookies, jeton CSRF et erreurs que api(). */
export async function upload<T = void>(
  path: string,
  method: 'POST' | 'PUT',
  body: FormData,
  onProgress?: (percent: number) => void,
): Promise<T> {
  const attempt = async () =>
    sendForm(path, method, body, await getCsrfToken(), onProgress);

  let response = await attempt();
  if (response.status === 403) {
    csrfToken = null;
    response = await attempt();
  }
  return result<T>(response, true);
}
