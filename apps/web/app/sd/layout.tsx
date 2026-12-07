import type { Metadata, Viewport } from 'next';
import './stillroom.css';
import { fontVars } from './fonts';
import { CookieNotice } from '@/shots/ui/cookie-notice';

// Stillroom (sd.northem.group) lives in the main web deployment: proxy.ts
// rewrites the sd. host into this folder and keeps the Northem session fresh.

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_STILLROOM_URL ?? 'https://sd.northem.group'),
  title: { absolute: 'Stillroom', template: '%s · Stillroom' },
  description: 'Northem’s shot reference library: film stills with the camera, lens, light and framing behind them.',
  robots: { index: false, follow: false },   // the library; the public pages in (site) opt back in
  openGraph: { siteName: 'Stillroom', type: 'website' },
  icons: { icon: [{ url: '/stillroom/icon.svg', type: 'image/svg+xml' }] },
  appleWebApp: { capable: true, title: 'Stillroom', statusBarStyle: 'black-translucent' },
};
export const viewport: Viewport = { themeColor: '#0e0e0f', viewportFit: 'cover' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className={`sr ${fontVars}`}>{children}<CookieNotice /></div>;
}
