import { siteUrl } from '@northem/core/env';
import { siteForHost } from '@/host-site';

export function GET(request: Request) {
  const site = siteForHost(request.headers.get('host'));
  const body = `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl(site, '/sitemap.xml')}\n`;
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
