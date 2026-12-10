'use client';

import { useEffect, useState } from 'react';
import { AddressForm, type AddressFormValues } from '../../../components/compte/AddressForm';
import { AddressList } from '../../../components/compte/AddressList';
import {
  createAddress,
  deleteAddress,
  fetchAddresses,
  setDefaultAddress,
  updateAddress,
} from '../../../lib/compte/account-api';
import { useCustomer } from '../../../lib/compte/use-customer';
import type { SavedAddress } from '../../../components/compte/types';

export function AdressesClient() {
  const { profile, loading } = useCustomer();
  const [addresses, setAddresses] = useState<SavedAddress[] | null>(null);
  const [editing, setEditing] = useState<SavedAddress | 'new' | null>(null);

  useEffect(() => {
    if (!profile) return;
    fetchAddresses().then((result) => {
      if (result.ok) setAddresses(result.data);
    });
  }, [profile]);

  if (loading || !profile || !addresses) {
    return null;
  }

  async function save(values: AddressFormValues) {
    const payload = { ...values, label: values.label || null };
    const result =
      editing === 'new' || editing === null
        ? await createAddress(payload)
        : await updateAddress(editing.id, payload);
    if (!result.ok) {
      return { ok: false as const, message: result.message };
    }
    const refreshed = await fetchAddresses();
    if (refreshed.ok) setAddresses(refreshed.data);
    setEditing(null);
    return { ok: true as const };
  }

  if (editing !== null) {
    return (
      <AddressForm
        initial={editing === 'new' ? {} : editing}
        onSubmit={save}
        onCancel={() => setEditing(null)}
        submitLabel={editing === 'new' ? 'Ajouter l’adresse' : 'Enregistrer'}
      />
    );
  }

  return (
    <AddressList
      addresses={addresses}
      onAdd={() => setEditing('new')}
      onEdit={(id) => {
        const found = addresses.find((address) => address.id === id);
        if (found) setEditing(found);
      }}
      onDelete={async (id) => {
        const result = await deleteAddress(id);
        if (result.ok) {
          setAddresses((current) => current?.filter((a) => a.id !== id) ?? null);
        }
      }}
      onSetDefault={async (id) => {
        const result = await setDefaultAddress(id);
        if (result.ok) {
          const refreshed = await fetchAddresses();
          if (refreshed.ok) setAddresses(refreshed.data);
        }
      }}
    />
  );
}
