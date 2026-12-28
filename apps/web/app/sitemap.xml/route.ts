import type { NextRequest } from 'next/server';
import { SD_URL, isStillroomHost } from '@/shots/seo';
import { publicFilms } from '@/shots/data';
import { FJORD_URL, isFjordHost } from '@/fjord';
import { siteForHost, sitePaths } from '@/host-site';
import { siteUrl } from '@northem/core/env';
import { getDivisions, listPeople, listProjects } from '@northem/core/queries';
import { projectHref } from '@northem/ui/public';
import type { SiteKey } from '@northem/core/types';

export const revalidate = 3600;

const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);
const wrap = (urls: string[]) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
const headers = { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' };

export async function GET(req: NextRequest) {
  const host = req.headers.get('host') ?? '';
  if (isFjordHost(host)) return new Response(wrap([`<url><loc>${FJORD_URL}/</loc></url>`]), { headers });
  // The houses and SSTV: home, nav and brand pages of the site on this host.
  if (!isStillroomHost(host, req.cookies.get('nm_site')?.value)) {
    const site = siteForHost(host);
    return new Response(wrap([...sitePaths(site), ...(await detailUrls(site))].map((u) => `<url><loc>${esc(u)}</loc></url>`)), { headers });
  }
  const films = await publicFilms().catch(() => []);
  const pages = ['/welcome', '/explore', '/guidelines', '/terms', '/privacy', '/cookies', '/copyright'];
  const urls = [
    ...pages.map((p) => `<url><loc>${SD_URL}${p}</loc><changefreq>${p === '/explore' ? 'daily' : 'monthly'}</changefreq></url>`),
    ...films.map((f) => `<url><loc>${SD_URL}/film/${f.id}</loc><lastmod>${esc(String(f.updated_at).slice(0, 10))}</lastmod><changefreq>weekly</changefreq></url>`),
  ];
  return new Response(wrap(urls), { headers });
}

// Project pages that live on this host, plus everyone in the credits (people
// pages exist on every house; northem.group is the one we list).
async function detailUrls(site: SiteKey): Promise<string[]> {
  try {
    const [projects, divisions, people] = await Promise.all([listProjects(null, 500), getDivisions(), site === 'landing' ? listPeople(500) : Promise.resolve([])]);
    const origin = siteUrl(site, '/');
    // A "current site" that matches nothing makes every href absolute.
    const urls = projects.map((p) => projectHref(p, divisions, '_' as SiteKey)).filter((u) => u.startsWith(origin));
    return [...urls, ...people.map((p) => siteUrl(site, `/people/${p.slug}`))];
  } catch {
    return [];
  }
}
