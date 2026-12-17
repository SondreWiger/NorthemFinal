import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { cookieDomainFor, env, hasSupabase } from '../env';

/**
 * Refreshes the Supabase session in proxy.ts and returns the response plus
 * the user (null when signed out). Apps add their own redirects on top.
 */
export async function refreshSession(request: NextRequest, response = NextResponse.next({ request })) {
  if (!hasSupabase) return { response, user: null };
  const domain = cookieDomainFor(request.headers.get('host') ?? request.nextUrl.hostname, process.env.COOKIE_DOMAIN || undefined);
  let res = response;
  const supabase = createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookieOptions: domain ? { domain } : undefined,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        res = NextResponse.next({ request });
        for (const { name, value, options } of list) res.cookies.set(name, value, { ...options, ...(domain ? { domain } : {}) });
      },
    },
  });
  // getClaims checks the access token's signature locally against the
  // project's published keys (fetched once and cached), so most requests cost
  // no round trip to Supabase Auth. It still refreshes an expired session, and
  // falls back to a getUser call for projects on the old shared-secret keys.
  const { data } = await supabase.auth.getClaims();
  const c = data?.claims;
  return { response: res, user: c?.sub ? { id: c.sub, email: (c.email as string | undefined) ?? '' } : null };
}
