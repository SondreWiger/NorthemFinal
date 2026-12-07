import { NextResponse, type NextRequest } from 'next/server';
import { refreshSession } from '@northem/core/supabase/proxy';
import { hasSupabase } from '@northem/core/env';

// One deployment, seven sites (the houses, Spoke Society TV at sstv. and the Stillroom shot library at sd.). The hostname picks the site and the request is
// rewritten into that site's folder: prod.northem.group/work -> /prod/work.
// Works locally with prod.localhost:3000 and on Vercel preview URLs with ?site=.

const SITES = ['prod', 'dev', 'specprod', 'so', 'sstv', 'sd'] as const;
const ALIASES: Record<string, (typeof SITES)[number]> = { productions: 'prod', development: 'dev', sonorthem: 'so', spokesociety: 'sstv', stillroom: 'sd' };

export async function proxy(request: NextRequest) {
  const host = (request.headers.get('host') ?? '').split(':')[0]!.toLowerCase();
  const sub = host.split('.')[0]!;
  const url = request.nextUrl.clone();

  // Preview deployments have one hostname: ?site=specprod sets a cookie.
  const param = url.searchParams.get('site');
  const cookieSite = request.cookies.get('nm_site')?.value;
  let site: string = (SITES as readonly string[]).includes(sub) ? sub : ALIASES[sub] ?? 'landing';
  const isPreview = host.endsWith('.vercel.app') || host === 'localhost';
  if (isPreview && param && ['landing', ...SITES].includes(param)) site = param;
  else if (isPreview && cookieSite && ['landing', ...SITES].includes(cookieSite)) site = cookieSite;

  if (site === 'sd') return stillroom(request, url, isPreview && param ? site : null);

  url.pathname = `/${site}${url.pathname === '/' ? '' : url.pathname}`;
  const res = NextResponse.rewrite(url);
  if (isPreview && param) res.cookies.set('nm_site', site, { path: '/', sameSite: 'lax' });
  return res;
}

// Stillroom needs a Northem account: keep the shared session fresh and send
// signed-out visitors to its /login. Without Supabase (local preview) it runs open on demo data.
const STILLROOM_PUBLIC = ['/login', '/auth'];

async function stillroom(request: NextRequest, url: URL, setCookie: string | null) {
  const path = url.pathname;
  const { response: refreshed, user } = await refreshSession(request);
  let res: NextResponse;
  if (hasSupabase && !user && !STILLROOM_PUBLIC.some((p) => path === p || path.startsWith(p + '/'))) {
    const to = request.nextUrl.clone();
    to.pathname = '/login';
    to.search = path === '/' ? '' : `?next=${encodeURIComponent(path + url.search)}`;
    res = NextResponse.redirect(to);
  } else {
    url.pathname = `/sd${path === '/' ? '' : path}`;
    res = NextResponse.rewrite(url, { request });
  }
  for (const c of refreshed.cookies.getAll()) res.cookies.set(c);
  if (setCookie) res.cookies.set('nm_site', setCookie, { path: '/', sameSite: 'lax' });
  return res;
}

export const config = {
  matcher: ['/((?!_next/|api/|favicon|icon|apple-icon|robots.txt|sitemap.xml|.*\\.[a-z0-9]{2,5}$).*)'],
};
