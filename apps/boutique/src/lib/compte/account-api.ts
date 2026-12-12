'use client';

// Même relais et même jeton CSRF que commande/cart-api.ts.
import { apiBase, getCsrfToken } from '../commande/cart-api';
import type {
  CustomerProfile,
  SavedAddress,
  WishlistItem,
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

export const register = (body: {
  fullName: string;
  email: string;
  phone: string | null;
  password: string;
  confirmPassword: string;
  website?: string;
  filledIn?: number;
}) => call<void>('/account/register', { method: 'POST', body });

export const verifyEmail = (email: string, code: string) =>
  call<void>('/account/verify-email', { method: 'POST', body: { email, code } });

export const resendCode = (email: string) =>
  call<void>('/account/verify-email/resend', { method: 'POST', body: { email } });

export const login = (email: string, password: string) =>
  call<CustomerProfile>('/account/login', { method: 'POST', body: { email, password } });

export const logout = () => call<void>('/account/logout', { method: 'POST' });

export const forgotPassword = (email: string) =>
  call<void>('/account/forgot-password', { method: 'POST', body: { email } });

export const resetPassword = (
  token: string,
  password: string,
  confirmPassword: string,
) =>
  call<void>('/account/reset-password', {
    method: 'POST',
    body: { token, password, confirmPassword },
  });

export const fetchMe = () => call<CustomerProfile>('/account/me');

export const updateProfile = (
  patch: Partial<Pick<CustomerProfile, 'fullName' | 'phone'>>,
) => call<CustomerProfile>('/account/me', { method: 'PATCH', body: patch });

export const changePassword = (
  currentPassword: string,
  newPassword: string,
  confirmPassword: string,
) =>
  call<void>('/account/password', {
    method: 'POST',
    body: { currentPassword, newPassword, confirmPassword },
  });

export const requestEmailChange = (newEmail: string, currentPassword: string) =>
  call<void>('/account/email', {
    method: 'POST',
    body: { newEmail, currentPassword },
  });

export const confirmEmailChange = (code: string) =>
  call<CustomerProfile>('/account/email/confirm', { method: 'POST', body: { code } });

export const deleteAccount = (password: string) =>
  call<void>('/account/me', { method: 'DELETE', body: { password } });

export const fetchWishlist = () => call<WishlistItem[]>('/account/wishlist');

export const addToWishlist = (productId: string) =>
  call<void>(`/account/wishlist/${productId}`, { method: 'POST' });

export const removeFromWishlist = (productId: string) =>
  call<void>(`/account/wishlist/${productId}`, { method: 'DELETE' });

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

export const fetchOrderDetail = (number: string) =>
  call<OrderSummary & { items: unknown[]; events: unknown[] }>(
    `/account/orders/${number}`,
  );

/** Formulaire de contact (public) : même relais, même jeton CSRF. */
export const sendContactMessage = (body: {
  name: string;
  contact: string;
  message: string;
  website?: string;
  filledIn?: number;
}) => call<void>('/contact', { method: 'POST', body });
