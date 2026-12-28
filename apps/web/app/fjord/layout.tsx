import type { Metadata, Viewport } from 'next';
import { siteUrl } from '@northem/core/env';
import { NorthemMark } from '@northem/ui/micro';
import { Motion } from '@/motion';
import { TOOLS } from '@/tools';
import { FJORD_LINE, FJORD_RELEASES, FJORD_URL } from '@/fjord';
import { jet } from '@/fonts/jet';
import { sans } from '@/fonts/sans';
import { space } from '@/fonts/space';
import { fontClass } from '@/fonts';
import '@/shell.css';
import './site.css';

// Fjord is a product, not a house: like Spoke Society TV it has its own chrome
// instead of SiteShell, and signs off as Northem Development's.

export const metadata: Metadata = {
  metadataBase: new URL(FJORD_URL),
  title: { absolute: 'Fjord, a browser in beta for Mac, Windows and Linux', template: '%s · Fjord' },
  description: 'A web browser in beta for Mac, Windows and Linux, with a start page you can draw on, tabs you can tie together, and notes that stay on top of your game. Try it on the page.',
  alternates: { canonical: '/' },
  openGraph: { siteName: 'Fjord', type: 'website', url: '/', images: [{ url: '/fjord/share.jpg', width: 1200, height: 630, alt: 'The word Fjord over a misty fjord, with a small sailing boat drawn on top' }] },
  twitter: { card: 'summary_large_image', images: ['/fjord/share.jpg'] },
  icons: { icon: [{ url: '/fjord/icon-32.png', sizes: '32x32', type: 'image/png' }], apple: [{ url: '/fjord/icon-180.png', sizes: '180x180' }] },
};

export const viewport: Viewport = { themeColor: '#2a2823' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div id="fjord" className={`fj ${fontClass(jet, sans, space)}`} data-look="fjord">
      <a href="#main" className="nm-skip">Skip to content</a>
      <main id="main">{children}</main>
      <footer className="fj-foot">
        <div className="fj-foot-grid">
          <a className="fj-foot-by" href={siteUrl('dev', '/')}><NorthemMark className="fj-mark" /><span>Made by Northem Development in Larvik, Norway</span></a>
          <nav aria-label="Fjord">
            <b>Fjord</b>
            <a href="#install">Download the beta</a>
            <a href={FJORD_RELEASES}>All versions</a>
            <a href={siteUrl('dev', '/contact')}>Contact</a>
          </nav>
          <nav aria-label="Our tools">
            <b>Our other tools</b>
            {TOOLS.filter((t) => t.url && t.slug !== 'fjord').map((t) => <a key={t.slug} href={t.url!}>{t.name}</a>)}
          </nav>
          <nav aria-label="Northem">
            <b>Northem</b>
            <a href={siteUrl('landing', '/')}>Northem</a>
            <a href={siteUrl('prod', '/')}>Northem Productions</a>
            <a href={siteUrl('dev', '/')}>Northem Development</a>
            <a href={siteUrl('specprod', '/')}>Specprod</a>
            <a href={siteUrl('so', '/')}>SoNorthem</a>
          </nav>
        </div>
        <p className="fj-foot-legal">© {new Date().getFullYear()} Northem, Larvik</p>
      </footer>
      <Motion />
    </div>
  );
}
