import { NextResponse, after, type NextRequest } from 'next/server';
import { getSession } from '@northem/core/session';
import { supabaseServer } from '@northem/core/supabase/server';
import { supabaseAdmin, hasServiceRole } from '@northem/core/supabase/admin';
import { appByAud, isAllowedRedirect, signAssertion, ssoReady } from '@northem/core/suite';

/**
 * GET /oauth/<app>?state=…&redirect_uri=…
 *
 * The suite's sign-in hand-off. An app (Screenplay Studio, Graphite, Cinderra,
 * Philia) sends the browser here; we sign the person in on the portal if they
 * aren't already (the proxy sends them to /login and back), then return a
 * two-minute signed assertion of who they are and which company they're
 * working in. See packages/core/src/suite.ts and SUITE.md.
 */
export async function GET(request: NextRequest, ctx: RouteContext<'/oauth/[app]'>) {
  const { app: aud } = await ctx.params;
  const url = request.nextUrl;
  const app = appByAud(aud);
  const state = url.searchParams.get('state') ?? '';
  const redirectUri = url.searchParams.get('redirect_uri') ?? '';

  // Never redirect to an address we haven't checked: show a plain error instead.
  if (!app || !ssoReady(app)) return new NextResponse('This app is not connected to the portal yet.', { status: 404 });
  if (!isAllowedRedirect(app, redirectUri)) return new NextResponse('That return address is not allowed.', { status: 400 });
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(state)) return new NextResponse('Missing or malformed state.', { status: 400 });

  const back = new URL(redirectUri);
  back.searchParams.set('state', state);

  const s = await getSession();
  if (!s) {
    const login = new URL('/login', url.origin);
    login.searchParams.set('next', url.pathname + url.search);
    return NextResponse.redirect(login);
  }

  // Whether the company switched this app off, and whether the address is
  // confirmed (apps may match an existing account by it), in one round trip.
  const supabase = await supabaseServer();
  const [apps, { data: who }] = await Promise.all([
    s.role ? supabase.from('org_apps').select('enabled').eq('org_id', s.org.id).eq('app', app.id).maybeSingle() : null,
    supabase.auth.getUser(),
  ]);
  if (apps?.data && !(apps.data as { enabled: boolean }).enabled) {
    back.searchParams.set('error', 'app_disabled');
    return NextResponse.redirect(back);
  }

  const assertion = signAssertion(app, state, {
    sub: s.userId,
    email_verified: Boolean(who.user?.email_confirmed_at),
    name: s.profile.display_name || s.email.split('@')[0] || 'Member',
    email: s.email || undefined,
    avatar_url: s.profile.avatar_url ?? undefined,
    org: s.role ? {
      id: s.org.id, slug: s.org.slug, name: s.org.name, role: s.role,
      logo_url: s.org.branding?.logo_url, accent: s.org.branding?.accent,
    } : undefined,
  });

  if (hasServiceRole()) {
    // Best effort: lets the portal show who uses which app. Written after the
    // redirect has gone out, so opening an app never waits on it.
    const row = { user_id: s.userId, app: app.id, org_id: s.role ? s.org.id : null, last_at: new Date().toISOString() };
    after(async () => { await supabaseAdmin().from('suite_links').upsert(row, { onConflict: 'user_id,app' }).then(() => undefined, () => undefined); });
  }

  back.searchParams.set('assertion', assertion);
  const res = NextResponse.redirect(back);
  res.headers.set('Cache-Control', 'no-store');
  res.headers.set('Referrer-Policy', 'no-referrer');
  return res;
}
