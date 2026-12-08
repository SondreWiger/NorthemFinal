import type { NextRequest } from 'next/server';
import { SD_URL, isStillroomHost } from '@/shots/seo';
import { publicFilms } from '@/shots/data';

export const revalidate = 3600;

const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);

export async function GET(req: NextRequest) {
  if (!isStillroomHost(req.headers.get('host') ?? '', req.cookies.get('nm_site')?.value)) return new Response('Not found', { status: 404 });
  const films = await publicFilms().catch(() => []);
  const pages = ['/welcome', '/explore', '/guidelines', '/terms', '/privacy', '/cookies', '/copyright'];
  const urls = [
    ...pages.map((p) => `<url><loc>${SD_URL}${p}</loc><changefreq>${p === '/explore' ? 'daily' : 'monthly'}</changefreq></url>`),
    ...films.map((f) => `<url><loc>${SD_URL}/film/${f.id}</loc><lastmod>${esc(String(f.updated_at).slice(0, 10))}</lastmod><changefreq>weekly</changefreq></url>`),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
