import type { Metadata, Viewport } from 'next';
import { env, siteUrl } from '@northem/core/env';
import { NorthemMark } from '@northem/ui/micro';
import { Motion } from '@/motion';
import { TOOLS } from '@/tools';
import { SSTV, subscribeUrl } from '@/sstv';
import '@/shell.css';
import './site.css';

// Spoke Society TV runs its own chrome instead of SiteShell: it is a channel
// with its own name and look, and only signs off as a Northem Productions one.

export const metadata: Metadata = {
  metadataBase: new URL(env.sstvUrl),
  title: { default: 'Spoke Society TV', template: '%s · Spoke Society TV' },
  description: 'Mountain bikes, skis and snowboards at full speed. A Northem Productions channel on YouTube.',
  openGraph: { siteName: 'Spoke Society TV', type: 'website' },
};

export const viewport: Viewport = { themeColor: '#0a0a0a' };

const NAV = [
  { href: '#videos', label: 'Videos' },
  { href: '#channels', label: 'MTB / Ski / Board' },
  { href: '#rules', label: 'Rules' },
  { href: '#ride', label: 'Ride with us' },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const sub = subscribeUrl();
  const year = new Date().getFullYear();
  return (
    <div className="sstv" data-site="sstv">
      <a href="#main" className="nm-skip">Skip to content</a>
      <header className="v-head">
        <a href="/" className="v-logo" aria-label="Spoke Society TV home">
          <span className="v-badge">SSTV</span>
          <span className="v-logo-name">Spoke Society TV</span>
        </a>
        <nav aria-label="Main" className="v-nav">
          {NAV.map((n) => <a key={n.href} href={n.href}>{n.label}</a>)}
        </nav>
        {sub
          ? <a className="v-yt" href={sub}>Subscribe</a>
          : <a className="v-yt" href="#subscribe">Subscribe</a>}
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
            <p className="v-foot-line">Same crew that makes our films, on bikes, skis and boards.</p>
          </div>
          <nav aria-label="Channel">
            <span className="v-mono">Channel</span>
            {SSTV.youtubeUrl ? <a href={SSTV.youtubeUrl}>YouTube</a> : null}
            {NAV.map((n) => <a key={n.href} href={n.href}>{n.label}</a>)}
            <a href={siteUrl('prod', '/contact')}>Pitch an edit</a>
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
        <p className="v-foot-legal"><span>© {year} Northem, Oslo</span><span>Ride within your limits. Ours took years.</span></p>
      </footer>
      <Motion />
    </div>
  );
}
