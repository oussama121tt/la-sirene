'use client';

// Même relais et même jeton CSRF que commande/cart-api.ts.
import { apiBase, getCsrfToken } from '../commande/cart-api';
import type {
  CustomerProfile,
  SavedAddress,
} from '../../components/compte/types';
import type { OrderSummary } from '../../components/commande/types';

export type AccountResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string };

async function call<T>(
  path: string,
  init: { method: string; body?: unknown } = { method: 'GET' },
): Promise<AccountResult<T>> {
  const needsCsrf = init.method !== 'GET';
  let response: Response;
  const run = async (token?: string) =>
    fetch(`${apiBase()}/api${path}`, {
      method: init.method,
      credentials: 'include',
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { 'X-CSRF-Token': token } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
  try {
    response = await run(needsCsrf ? await getCsrfToken() : undefined);
    if (needsCsrf && response.status === 403) {
      response = await run(await getCsrfToken(true));
    }
  } catch {
    return { ok: false, message: 'Impossible de joindre le serveur.' };
  }
  if (response.status === 204) {
    return { ok: true, data: undefined as T };
  }
  if (response.ok) {
    return { ok: true, data: (await response.json()) as T };
  }
  const body = (await response.json().catch(() => null)) as {
    message?: string;
  } | null;
  return {
    ok: false,
    message: body?.message ?? 'Une erreur est survenue.',
  };
}

export const startOtp = (phone: string) =>
  call<void>('/account/otp/start', { method: 'POST', body: { phone } });

export const login = (phone: string, code: string) =>
  call<CustomerProfile>('/account/login', { method: 'POST', body: { phone, code } });

export const logout = () => call<void>('/account/logout', { method: 'POST' });

export const fetchMe = () => call<CustomerProfile>('/account/me');

export const updateProfile = (
  patch: Partial<Pick<CustomerProfile, 'fullName' | 'email'>>,
) => call<CustomerProfile>('/account/me', { method: 'PATCH', body: patch });

export const fetchAddresses = () => call<SavedAddress[]>('/account/addresses');

export const createAddress = (
  address: Omit<SavedAddress, 'id'>,
) => call<SavedAddress>('/account/addresses', { method: 'POST', body: address });

export const updateAddress = (id: string, address: Omit<SavedAddress, 'id'>) =>
  call<SavedAddress>(`/account/addresses/${id}`, { method: 'PATCH', body: address });

export const deleteAddress = (id: string) =>
  call<void>(`/account/addresses/${id}`, { method: 'DELETE' });

export const setDefaultAddress = (id: string) =>
  call<void>(`/account/addresses/${id}/default`, { method: 'POST' });

export const fetchOrders = () => call<OrderSummary[]>('/account/orders');
