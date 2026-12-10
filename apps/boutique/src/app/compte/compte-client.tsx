'use client';

import { useRouter } from 'next/navigation';
import { AccountMenu } from '../../components/compte/AccountMenu';
import { logout } from '../../lib/compte/account-api';
import { useCustomer } from '../../lib/compte/use-customer';

export function CompteClient() {
  const router = useRouter();
  const { profile, loading } = useCustomer();

  if (loading || !profile) {
    return null;
  }

  return (
    <AccountMenu
      profile={profile}
      onLogout={async () => {
        await logout();
        router.replace('/compte/connexion');
      }}
    />
  );
}
