import { NextResponse, type NextRequest } from 'next/server';
import { refreshSession } from '@northem/core/supabase/proxy';

// Keep the Supabase session fresh and send signed-out visitors to /login.
// /api/cron checks its own secret (Vercel Cron carries no session).
const PUBLIC = ['/login', '/auth', '/invite', '/no-access', '/start', '/api/cron'];

export async function proxy(request: NextRequest) {
  // Link labels are printed upper-case (a smaller QR); send /I/01210 to /i/01210.
  if (request.nextUrl.pathname.startsWith('/I/')) {
    const url = request.nextUrl.clone();
    url.pathname = '/i/' + url.pathname.slice(3);
    return NextResponse.redirect(url);
  }
  const { response, user } = await refreshSession(request);
  const path = request.nextUrl.pathname;
  if (!user && !PUBLIC.some((p) => path === p || path.startsWith(p + '/'))) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = path === '/' ? '' : `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/|favicon|icon|apple-icon|robots.txt|.*\\.[a-z0-9]{2,5}$).*)'],
};
