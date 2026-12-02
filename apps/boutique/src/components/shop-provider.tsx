'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { NO_SHOP, type ShopInfo } from '../lib/shop';

const ShopContext = createContext<ShopInfo>(NO_SHOP);

/** Le nom et le téléphone de la boutique, pour les composants client. */
export function ShopProvider({
  value,
  children,
}: {
  value: ShopInfo;
  children: ReactNode;
}) {
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export const useShop = () => useContext(ShopContext);
