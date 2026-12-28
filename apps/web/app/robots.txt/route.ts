import type { NextRequest } from 'next/server';
import { siteUrl } from '@northem/core/env';
import { SD_URL, isStillroomHost } from '@/shots/seo';
import { FJORD_URL, isFjordHost } from '@/fjord';
import { siteForHost } from '@/host-site';

// One deployment serves several hosts, so robots.txt depends on the host.
export function GET(req: NextRequest) {
  const host = req.headers.get('host') ?? '';
  const sd = isStillroomHost(host, req.cookies.get('nm_site')?.value);
  const body = sd
    ? ['User-agent: *', 'Allow: /welcome', 'Allow: /explore', 'Allow: /film/', 'Allow: /guidelines', 'Allow: /terms', 'Allow: /privacy', 'Allow: /cookies', 'Allow: /copyright',
       'Disallow: /s/', 'Disallow: /api/', 'Disallow: /account', 'Disallow: /shot/', 'Disallow: /films/', 'Disallow: /collections', 'Disallow: /review', 'Disallow: /submissions',
       '', `Sitemap: ${SD_URL}/sitemap.xml`, ''].join('\n')
    // Everything on the house sites is public and meant to be found, by search
    // engines and by AI assistants (which only recommend what they have read).
    : ['User-agent: *', 'Allow: /', '', `Sitemap: ${isFjordHost(host) ? `${FJORD_URL}/sitemap.xml` : siteUrl(siteForHost(host), '/sitemap.xml')}`, ''].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
