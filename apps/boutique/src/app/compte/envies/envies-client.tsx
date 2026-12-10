'use client';

import { useEffect, useState } from 'react';
import { WishlistGrid } from '../../../components/compte/WishlistGrid';
import { fetchWishlist, removeFromWishlist } from '../../../lib/compte/account-api';
import { useCustomer } from '../../../lib/compte/use-customer';
import type { WishlistItem } from '../../../components/compte/types';

export function EnviesClient() {
  const { profile, loading } = useCustomer();
  const [items, setItems] = useState<WishlistItem[] | null>(null);

  useEffect(() => {
    if (!profile) return;
    fetchWishlist().then((result) => {
      if (result.ok) setItems(result.data);
    });
  }, [profile]);

  if (loading || !profile || !items) {
    return null;
  }

  return (
    <WishlistGrid
      items={items}
      onRemove={(id) => {
        setItems((current) => current?.filter((item) => item.id !== id) ?? null);
        void removeFromWishlist(id);
      }}
    />
  );
}
