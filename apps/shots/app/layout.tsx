import type { Metadata, Viewport } from 'next';
import './globals.css';
import { fontVars } from './fonts';

export const metadata: Metadata = {
  title: { default: 'Shot Data', template: '%s · Shot Data' },
  description: 'Northem’s shot reference library: film stills with the camera, lens, light and framing behind them.',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'Shot Data', statusBarStyle: 'black-translucent' },
};
export const viewport: Viewport = { themeColor: '#0a0a0a', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVars}>
      <body>{children}</body>
    </html>
  );
}
