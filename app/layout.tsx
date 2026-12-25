import type { Metadata, Viewport } from 'next';
import { Onest, Unbounded } from 'next/font/google';
import type { ReactNode } from 'react';
import { BASE } from '../lib/platform';
import { THEME_SCRIPT } from '../lib/theme';
import './globals.css';

const onest = Onest({ subsets: ['cyrillic', 'cyrillic-ext', 'latin', 'latin-ext'], variable: '--onest', display: 'swap' });
const unbounded = Unbounded({ subsets: ['cyrillic', 'cyrillic-ext', 'latin', 'latin-ext'], weight: ['600'], variable: '--unbounded', display: 'swap' });

const title = 'Tiyn', description = 'Загрузите выписку Kaspi или Halyk и увидите, на что уходят деньги. Данные остаются на вашем устройстве.';
export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_ORIGIN ?? 'http://localhost:3000'),
  title, description,
  manifest: BASE + '/manifest.webmanifest',
  icons: { icon: BASE + '/icon-192.png', apple: BASE + '/icon-180.png' },
  // Карточка, которую показывают мессенджеры, когда им отправляют ссылку
  openGraph: { type: 'website', locale: 'ru_KZ', siteName: title, title, description, images: [{ url: BASE + '/og.jpg', width: 1200, height: 630, alt: 'Tiyn: все траты в одном месте' }] },
  twitter: { card: 'summary_large_image' },
  appleWebApp: { capable: true, title: 'Tiyn', statusBarStyle: 'black-translucent' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0B1240' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru" className={`${onest.variable} ${unbounded.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body>{children}</body>
    </html>
  );
}
