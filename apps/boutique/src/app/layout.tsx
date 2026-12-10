import type { Metadata, Viewport } from 'next';
import { Inter, Oswald } from 'next/font/google';
import type { ReactNode } from 'react';
import { AnnouncementBar } from '../components/announcement-bar';
import { BottomNav } from '../components/bottom-nav';
import { CartProvider } from '../components/cart-provider';
import { ChatBubble } from '../components/chat-bubble';
import { Footer } from '../components/Footer';
import { Header } from '../components/header';
import { ShopProvider } from '../components/shop-provider';
import { SearchProvider } from '../components/search/search-provider';
import { getMenu } from '../lib/menu';
import { getShop } from '../lib/shop-data';
import { siteUrl } from '../lib/site';
import './globals.css';

// Téléchargées à la compilation puis servies par l'application elle-même.
const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-inter',
});
const oswald = Oswald({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-oswald',
});

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: {
    default: 'La Sirène | Matériel de pêche en Tunisie',
    template: '%s | La Sirène',
  },
  description: 'Matériel de pêche en Tunisie.',
  applicationName: 'La Sirène',
  icons: {
    icon: [
      { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/favicon-48.png', sizes: '48x48', type: 'image/png' },
    ],
    apple: '/icons/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#144e76',
  viewportFit: 'cover',
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Le catalogue, mis en cache : l'API n'est pas appelée à chaque page.
  const [menu, shop] = await Promise.all([getMenu(), getShop()]);
  return (
    <html lang="fr" className={`${inter.variable} ${oswald.variable}`}>
      {/* Conteneur de page : une section peut s'étendre sur toute la largeur
          visible (unités cqw), sans compter la barre de défilement. */}
      <body className="@container/page min-h-dvh antialiased">
        <ShopProvider value={{ name: shop.name, phone: shop.phone }}>
          <CartProvider>
            <SearchProvider techniques={menu?.techniques ?? []}>
              <AnnouncementBar />
              <Header menu={menu} />
              {/* Marge basse : la barre fixe ne masque pas le contenu. */}
              <main className="px-safe mx-auto w-full max-w-5xl py-6 pb-10 lg:pb-16">
                {children}
              </main>
              <Footer shop={shop} />
              <ChatBubble />
              <BottomNav />
            </SearchProvider>
          </CartProvider>
        </ShopProvider>
      </body>
    </html>
  );
}
