import { NextResponse, type NextRequest } from 'next/server';
import { ORG_COOKIE, myOrgs } from '@northem/core/session';
import { cookieDomainFor, serverEnv, safeNext } from '@northem/core/env';

/** POST /suite/switch (org=<slug>): work in another company you belong to. */
export async function POST(request: NextRequest) {
  const fd = await request.formData();
  const slug = String(fd.get('org') ?? '');
  const next = safeNext(fd.get('next'));
  const mine = await myOrgs();
  const res = NextResponse.redirect(new URL(next, request.nextUrl.origin), 303);
  if (!mine.some((o) => o.slug === slug)) return res;
  res.cookies.set(ORG_COOKIE, slug, {
    path: '/', sameSite: 'lax', secure: request.nextUrl.protocol === 'https:', httpOnly: true, maxAge: 60 * 60 * 24 * 365,
    domain: cookieDomainFor(request.headers.get('host') ?? '', serverEnv().cookieDomain),
  });
  return res;
}
