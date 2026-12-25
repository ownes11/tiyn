import type { Metadata, Viewport } from 'next';
import { Onest, Unbounded } from 'next/font/google';
import type { ReactNode } from 'react';
import { THEME_SCRIPT } from '../lib/theme';
import './globals.css';

const onest = Onest({ subsets: ['cyrillic', 'cyrillic-ext', 'latin', 'latin-ext'], variable: '--onest', display: 'swap' });
const unbounded = Unbounded({ subsets: ['cyrillic', 'cyrillic-ext', 'latin', 'latin-ext'], weight: ['600'], variable: '--unbounded', display: 'swap' });

export const metadata: Metadata = {
  title: 'Tiyn',
  description: 'Учёт личных финансов: карты, наличные и чеки в одном месте.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon-192.png', apple: '/icon-180.png' },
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
