import type { NextRequest } from 'next/server';
import { SD_URL, isStillroomHost } from '@/shots/seo';
import { publicFilms } from '@/shots/data';
import { siteForHost, sitePaths } from '@/host-site';

export const revalidate = 3600;

const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);
const wrap = (urls: string[]) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
const headers = { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' };

export async function GET(req: NextRequest) {
  const host = req.headers.get('host') ?? '';
  // The houses and SSTV: home, nav and brand pages of the site on this host.
  if (!isStillroomHost(host, req.cookies.get('nm_site')?.value)) {
    return new Response(wrap(sitePaths(siteForHost(host)).map((u) => `<url><loc>${esc(u)}</loc></url>`)), { headers });
  }
  const films = await publicFilms().catch(() => []);
  const pages = ['/welcome', '/explore', '/guidelines', '/terms', '/privacy', '/cookies', '/copyright'];
  const urls = [
    ...pages.map((p) => `<url><loc>${SD_URL}${p}</loc><changefreq>${p === '/explore' ? 'daily' : 'monthly'}</changefreq></url>`),
    ...films.map((f) => `<url><loc>${SD_URL}/film/${f.id}</loc><lastmod>${esc(String(f.updated_at).slice(0, 10))}</lastmod><changefreq>weekly</changefreq></url>`),
  ];
  return new Response(wrap(urls), { headers });
}
