import type { Metadata } from 'next';
import { siteUrl } from '@northem/core/env';
import { SITE_CONFIG } from '@/sites';

// Share image, favicon and base URL for each house. Without a per-house
// metadataBase every relative URL resolved to northem.group, and the houses had
// no favicon or share image at all. Images: public/og (scripts/share-images.js).
const BRAND = { landing: 'northem', prod: 'productions', dev: 'development', specprod: 'specprod', so: 'sonorthem' } as const;

export function houseMeta(site: keyof typeof BRAND): Metadata {
  const c = SITE_CONFIG[site];
  const b = BRAND[site];
  const image = { url: `/og/${site}.png`, width: 1200, height: 630, alt: c.name };
  return {
    metadataBase: new URL(siteUrl(site, '/')),
    description: c.description,
    openGraph: { siteName: c.name, type: 'website', description: c.description, images: [image] },
    twitter: { card: 'summary_large_image', images: [image.url] },
    icons: {
      icon: [{ url: `/brand/${b}/${b}-favicon.svg`, type: 'image/svg+xml' }, { url: `/brand/${b}/${b}-icon-32.png`, sizes: '32x32', type: 'image/png' }],
      apple: [{ url: `/brand/${b}/${b}-icon-180.png`, sizes: '180x180' }],
    },
  };
}
