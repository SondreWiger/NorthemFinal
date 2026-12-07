import { siteUrl } from '@northem/core/env';
import { isPrivateHost, siteForHost } from '@/host-site';

export function GET(request: Request) {
  const host = request.headers.get('host');
  const body = isPrivateHost(host) ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl(siteForHost(host), '/sitemap.xml')}\n`;
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
