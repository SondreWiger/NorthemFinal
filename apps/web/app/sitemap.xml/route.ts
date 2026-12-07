import { isStillroomHost, siteForHost, sitePaths, stillroomUrls } from '@/host-site';

export function GET(request: Request) {
  const host = request.headers.get('host') ?? '';
  const urls = isStillroomHost(host) ? stillroomUrls(host) : sitePaths(siteForHost(host));
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
