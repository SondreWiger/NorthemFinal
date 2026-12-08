import type { NextRequest } from 'next/server';
import { SD_URL, isStillroomHost } from '@/shots/seo';

// One deployment serves several hosts, so robots.txt depends on the host.
export function GET(req: NextRequest) {
  const sd = isStillroomHost(req.headers.get('host') ?? '', req.cookies.get('nm_site')?.value);
  const body = sd
    ? ['User-agent: *', 'Allow: /welcome', 'Allow: /explore', 'Allow: /film/', 'Allow: /guidelines', 'Allow: /terms', 'Allow: /privacy', 'Allow: /cookies', 'Allow: /copyright',
       'Disallow: /s/', 'Disallow: /api/', 'Disallow: /account', 'Disallow: /shot/', 'Disallow: /films/', 'Disallow: /collections', 'Disallow: /review', 'Disallow: /submissions',
       '', `Sitemap: ${SD_URL}/sitemap.xml`, ''].join('\n')
    : ['User-agent: *', 'Allow: /', ''].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
