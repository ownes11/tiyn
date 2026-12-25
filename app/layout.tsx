import type { Metadata, Viewport } from 'next';
import { Golos_Text, Unbounded } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const golos = Golos_Text({ subsets: ['cyrillic', 'cyrillic-ext', 'latin'], variable: '--golos', display: 'swap' });
const unbounded = Unbounded({ subsets: ['cyrillic', 'cyrillic-ext', 'latin'], variable: '--unbounded', display: 'swap' });

export const metadata: Metadata = {
  title: 'Tiyn',
  description: 'Учёт личных финансов: карты, наличные и чеки в одном месте.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon-192.png', apple: '/icon-180.png' },
  appleWebApp: { capable: true, title: 'Tiyn', statusBarStyle: 'default' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#EEF3F6' };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="ru" className={`${golos.variable} ${unbounded.variable}`}><body>{children}</body></html>;
}
