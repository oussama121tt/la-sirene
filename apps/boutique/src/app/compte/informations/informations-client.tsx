'use client';

import { useRouter } from 'next/navigation';
import { ChangePasswordForm } from '../../../components/compte/ChangePasswordForm';
import { DeleteAccountForm } from '../../../components/compte/DeleteAccountForm';
import { EmailChangeForm } from '../../../components/compte/EmailChangeForm';
import { ProfileForm } from '../../../components/compte/ProfileForm';
import {
  changePassword,
  confirmEmailChange,
  deleteAccount,
  requestEmailChange,
  updateProfile,
} from '../../../lib/compte/account-api';
import { useCustomer } from '../../../lib/compte/use-customer';

export function InformationsClient() {
  const router = useRouter();
  const { profile, loading } = useCustomer();

  if (loading || !profile) {
    return null;
  }

  return (
    <div className="space-y-6">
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

      <EmailChangeForm
        onRequest={async (newEmail, currentPassword) => {
          const result = await requestEmailChange(newEmail, currentPassword);
          return result.ok ? { ok: true } : { ok: false, message: result.message };
        }}
        onConfirm={async (code) => {
          const result = await confirmEmailChange(code);
          return result.ok ? { ok: true } : { ok: false, message: result.message };
        }}
      />

      <ChangePasswordForm
        onSubmit={async (currentPassword, newPassword, confirmPassword) => {
          const result = await changePassword(currentPassword, newPassword, confirmPassword);
          return result.ok ? { ok: true } : { ok: false, message: result.message };
        }}
      />

      <DeleteAccountForm
        onSubmit={async (password) => {
          const result = await deleteAccount(password);
          if (!result.ok) {
            return { ok: false, message: result.message };
          }
          router.replace('/');
          return { ok: true };
        }}
      />
    </div>
  );
}
