'use client';

import { ProfileForm } from '../../../components/compte/ProfileForm';
import { updateProfile } from '../../../lib/compte/account-api';
import { useCustomer } from '../../../lib/compte/use-customer';

export function InformationsClient() {
  const { profile, loading } = useCustomer();

  if (loading || !profile) {
    return null;
  }

  return (
    <ProfileForm
      initial={profile}
      onSubmit={async (values) => {
        const result = await updateProfile(values);
        if (result.ok) {
          return { ok: true };
        }
        return { ok: false, message: result.message };
      }}
    />
  );
}
