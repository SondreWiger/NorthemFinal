import { siteUrl } from '@northem/core/env';
import { isStillroomHost, siteForHost } from '@/host-site';

export function GET(request: Request) {
  const host = request.headers.get('host') ?? '';
  const body = isStillroomHost(host)
    ? `User-agent: *\nAllow: /$\nAllow: /terms\nAllow: /privacy\nAllow: /cookies\nDisallow: /\n\nSitemap: https://${host.split(':')[0]}/sitemap.xml\n`
    : `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl(siteForHost(host), '/sitemap.xml')}\n`;
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
