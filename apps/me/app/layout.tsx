import type { Metadata, Viewport } from 'next';
import './globals.css';
import { fontVars } from './fonts';

export const metadata: Metadata = {
  title: { default: 'Meg', template: '%s · Meg' },
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'Meg', statusBarStyle: 'black-translucent' },
};
export const viewport: Viewport = { themeColor: '#0a0a0a', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nb" className={fontVars}>
      <body>{children}</body>
    </html>
  );
}
