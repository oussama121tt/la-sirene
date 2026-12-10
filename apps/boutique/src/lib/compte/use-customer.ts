'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { fetchMe } from './account-api';
import type { CustomerProfile } from '../../components/compte/types';

/** Redirige vers la connexion si aucune session client n'est active. */
export function useCustomer(): { profile: CustomerProfile | null; loading: boolean } {
  const router = useRouter();
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchMe().then((result) => {
      if (!active) return;
      if (result.ok) {
        setProfile(result.data);
        setLoading(false);
      } else {
        router.replace('/compte/connexion');
      }
    });
    return () => {
      active = false;
    };
  }, [router]);

  return { profile, loading };
}
