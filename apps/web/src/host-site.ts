import type { SiteKey } from '@northem/core/types';
import { siteUrl } from '@northem/core/env';
import { SITE_CONFIG } from '@/sites';

// Same hostname rule as proxy.ts, for files the proxy leaves alone (robots.txt, sitemap.xml).
const ALIASES: Record<string, SiteKey> = { prod: 'prod', productions: 'prod', dev: 'dev', development: 'dev', specprod: 'specprod', so: 'so', sonorthem: 'so', sstv: 'sstv', spokesociety: 'sstv' };

/** Stillroom (sd.): only the landing and legal pages are public; the library sits behind a login. */
export function isStillroomHost(host: string | null): boolean {
  const sub = (host ?? '').split(':')[0]!.toLowerCase().split('.')[0]!;
  return sub === 'sd' || sub === 'stillroom';
}
export const STILLROOM_INDEXED = ['/', '/terms', '/privacy', '/cookies'];
export function stillroomUrls(host: string): string[] {
  const base = `https://${host.split(':')[0]}`;
  return STILLROOM_INDEXED.map((p) => base + p);
}

export function siteForHost(host: string | null): SiteKey {
  const sub = (host ?? '').split(':')[0]!.toLowerCase().split('.')[0]!;
  return ALIASES[sub] ?? 'landing';
}

/** The public pages of one site: home, its nav and its brand page. */
export function sitePaths(site: SiteKey): string[] {
  const nav = SITE_CONFIG[site].nav.map((n) => n.href);
  const extra = site === 'landing' ? ['/press', '/pro'] : site === 'sstv' ? ['/videos', '/brand/archive'] : [];
  return [...new Set(['/', ...nav, '/brand', ...extra])].map((p) => siteUrl(site, p));
}
