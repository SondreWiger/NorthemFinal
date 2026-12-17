import type { Metadata, Viewport } from 'next';
import { env, siteUrl } from '@northem/core/env';
import { NorthemMark } from '@northem/ui/micro';
import { Motion } from '@/motion';
import { TOOLS } from '@/tools';
import { SSTV, subscribeUrl } from '@/sstv';
import { SITE_CONFIG } from '@/sites';
import { archivo } from '@/fonts/archivo';
import { jet } from '@/fonts/jet';
import { playfair } from '@/fonts/playfair';
import { sans } from '@/fonts/sans';
import { fontClass } from '@/fonts';
import '@/shell.css';
import './site.css';

// Spoke Society TV runs its own chrome instead of SiteShell: it is a channel
// with its own name and look, and only signs off as a Northem Productions one.

export const metadata: Metadata = {
  metadataBase: new URL(env.sstvUrl),
  title: { absolute: 'Spoke Society TV', template: '%s · Spoke Society TV' },
  description: SITE_CONFIG.sstv.description,
  openGraph: { siteName: 'Spoke Society TV', type: 'website', images: [{ url: '/sstv/share-image-1200x630.png', width: 1200, height: 630, alt: 'Spoke Society TV' }] },
  twitter: { card: 'summary_large_image', images: ['/sstv/share-image-1200x630.png'] },
  // Brand files from the SSTV kit (project files sstv-brand); rebuild there, then copy.
  icons: {
    icon: [{ url: '/sstv/sstv-favicon.svg', type: 'image/svg+xml' }, { url: '/sstv/sstv-favicon-32.png', sizes: '32x32', type: 'image/png' }],
    apple: [{ url: '/sstv/sstv-icon-180.png', sizes: '180x180' }],
  },
};

export const viewport: Viewport = { themeColor: '#0a0a0a' };

const NAV = SITE_CONFIG.sstv.nav;

export default function Layout({ children }: { children: React.ReactNode }) {
  const sub = subscribeUrl();
  const year = new Date().getFullYear();
  return (
    <div className={`sstv ${fontClass(archivo, jet, playfair, sans)}`} data-site="sstv">
      <a href="#main" className="nm-skip">Skip to content</a>
      <header className="v-head">
        <a href="/" className="v-logo" aria-label="Spoke Society TV home">
          <span className="v-badge">SSTV</span>
          <span className="v-logo-name">Spoke Society TV</span>
        </a>
        <nav aria-label="Main" className="v-nav">
          {NAV.map((n) => <a key={n.href} href={n.href}>{n.label}</a>)}
        </nav>
        <a className="v-yt" href={sub ?? '/videos'}>{sub ? 'Subscribe' : 'Watch'}</a>
      </header>

      <main id="main">{children}</main>

      <footer className="v-foot">
        <a href="/" className="v-foot-word" aria-label="Spoke Society TV home">SSTV</a>
        <div className="v-foot-grid">
          <div>
            <p className="v-mono">A channel from</p>
            <a className="v-foot-prod" href={siteUrl('prod', '/')}>
              <NorthemMark className="v-foot-mark" /> Northem Productions
            </a>
            <p className="v-foot-line">Mountain biking, skiing and snowboarding, filmed by the Northem Productions crew.</p>
          </div>
          <nav aria-label="Channel">
            <span className="v-mono">Channel</span>
            {SSTV.youtubeUrl ? <a href={SSTV.youtubeUrl}>YouTube</a> : null}
            {SSTV.oldYoutubeUrl ? <a href={SSTV.oldYoutubeUrl}>Our old channel</a> : null}
            {NAV.map((n) => <a key={n.href} href={n.href}>{n.label}</a>)}
            <a href="/brand">Brand and logos</a>
          </nav>
          <nav aria-label="Northem">
            <span className="v-mono">Northem</span>
            <a href={siteUrl('landing', '/')}>Northem</a>
            <a href={siteUrl('prod', '/')}>Northem Productions</a>
            <a href={siteUrl('specprod', '/')}>Specprod</a>
            <a href={siteUrl('so', '/')}>SoNorthem</a>
            <a href={siteUrl('dev', '/')}>Northem Development</a>
          </nav>
          <nav aria-label="Tools">
            <span className="v-mono">Our tools</span>
            {TOOLS.filter((t) => t.url).map((t) => <a key={t.slug} href={t.url!}>{t.name}</a>)}
            <a href={siteUrl('landing', '/pro')}>Northem Pro</a>
          </nav>
        </div>
        <p className="v-foot-legal"><span>© {year} Northem, Oslo</span><span>A Northem Productions channel</span></p>
      </footer>
      <Motion />
    </div>
  );
}
