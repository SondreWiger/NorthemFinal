import type { SiteKey } from '@northem/core/types';
import { siteUrl } from '@northem/core/env';
import { SITE_CONFIG } from '@/sites';

// Same hostname rule as proxy.ts, for files the proxy leaves alone (robots.txt, sitemap.xml).
const ALIASES: Record<string, SiteKey> = { prod: 'prod', productions: 'prod', dev: 'dev', development: 'dev', specprod: 'specprod', so: 'so', sonorthem: 'so', sstv: 'sstv', spokesociety: 'sstv' };

/** Stillroom (sd.) is private, behind a Northem login: nothing there to index. */
export function isPrivateHost(host: string | null): boolean {
  const sub = (host ?? '').split(':')[0]!.toLowerCase().split('.')[0]!;
  return sub === 'sd' || sub === 'stillroom';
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
