import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { supabaseServer } from './supabase/server';
import { env, serverEnv } from './env';
import { orgRoleAtLeast } from './roles';
import type { Org, OrgMember, OrgRole, Profile } from './types';
import type { Permission } from './roles';

/** Cookie holding the company someone picked on the shared portal (suite). */
export const ORG_COOKIE = 'nm_org';

function hostOf(url: string) {
  try { return new URL(url).host.toLowerCase(); } catch { return ''; }
}

/**
 * The org this request is for. A whitelabel host in org_domains wins. On the
 * shared portal and admin hosts (and hosts nobody claimed) the company picked
 * in the switcher wins, so one portal serves every suite company. Falls back
 * to ORG_SLUG. Picking an org grants nothing: getSession checks membership and
 * RLS checks everything else.
 */
export const currentOrg = cache(async (): Promise<Org | null> => {
  const supabase = await supabaseServer();
  const host = (await headers()).get('host')?.toLowerCase() ?? '';
  const bare = host.split(':')[0] ?? '';
  const picked = (await cookies()).get(ORG_COOKIE)?.value;
  const okPick = picked && /^[a-z0-9][a-z0-9-]{1,40}$/.test(picked) ? picked : null;
  const sharedHosts = [hostOf(env.portalUrl), hostOf(env.adminUrl)];
  // The three lookups don't depend on each other, so ask for them at once:
  // one round trip to the database instead of up to three in a row.
  const [byHost, byPick, fallback] = await Promise.all([
    bare ? supabase.from('org_domains').select('org:orgs(*)').eq('host', bare).maybeSingle() : null,
    okPick ? supabase.from('orgs').select('*').eq('slug', okPick).maybeSingle() : null,
    supabase.from('orgs').select('*').eq('slug', serverEnv().orgSlug).maybeSingle(),
  ]);
  const hostOrg = (byHost?.data as { org: Org | null } | null)?.org ?? null;
  const shared = !hostOrg || sharedHosts.includes(host) || sharedHosts.includes(bare);
  if (shared && byPick?.data) return byPick.data as Org;
  if (hostOrg) return hostOrg;
  return (fallback.data as Org | null) ?? null;
});

/** The signed-in user's id and email from the verified session token, or null. */
export const currentUser = cache(async (): Promise<{ id: string; email: string } | null> => {
  const supabase = await supabaseServer();
  // Verified locally against the project's signing keys where it can be (see
  // supabase/proxy.ts), so a page doesn't pay a second Auth round trip after
  // the proxy has already checked the same token.
  const { data } = await supabase.auth.getClaims();
  const c = data?.claims;
  return c?.sub ? { id: c.sub, email: (c.email as string | undefined) ?? '' } : null;
});

/** Every org the signed-in person belongs to, for the company switcher. */
export const myOrgs = cache(async (): Promise<{ id: string; slug: string; name: string; role: OrgRole; logo_url: string | null }[]> => {
  const supabase = await supabaseServer();
  const { data } = await supabase.rpc('my_orgs');
  return (data as { id: string; slug: string; name: string; role: OrgRole; logo_url: string | null }[] | null) ?? [];
});

export interface Session {
  userId: string;
  email: string;
  profile: Profile;
  org: Org;
  member: OrgMember | null;
  role: OrgRole | null;
  perms: Set<string>;
  can: (perm: Permission) => boolean;
  atLeast: (role: OrgRole) => boolean;
}

/** The signed-in user with their org membership, or null. */
export const getSession = cache(async (): Promise<Session | null> => {
  // Which company the request is for doesn't depend on who is asking.
  const [user, org] = await Promise.all([currentUser(), currentOrg()]);
  if (!user || !org) return null;
  const supabase = await supabaseServer();
  // Profile, membership and the org's permission table in one go. Fetching
  // every role's permissions (a few dozen rows) beats waiting for the
  // membership before asking for just one role's.
  const [{ data: profile }, { data: member }, { data: rolePerms }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('org_members').select('*').eq('org_id', org.id).eq('user_id', user.id).maybeSingle(),
    supabase.from('role_permissions').select('role, perm').eq('org_id', org.id),
  ]);
  const m = member as OrgMember | null;
  const role = m && m.status === 'active' ? m.role : null;
  const perms = new Set(role ? ((rolePerms ?? []) as { role: string; perm: string }[]).filter((r) => r.role === role).map((r) => r.perm) : []);
  return {
    userId: user.id,
    email: user.email,
    profile: (profile as Profile) ?? ({ id: user.id, display_name: '', links: [], theme: {}, is_public: true } as unknown as Profile),
    org,
    member: m,
    role,
    perms,
    can: (perm) => role === 'owner' || perms.has(perm),
    atLeast: (r) => orgRoleAtLeast(role, r),
  };
});

/** For pages: signed in and an active member of the org (any role), else redirect. */
export async function requireMember(next = '/'): Promise<Session & { role: OrgRole }> {
  const s = await getSession();
  if (!s) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (!s.role) redirect('/no-access');
  return s as Session & { role: OrgRole };
}

/** For admin pages and actions. */
export async function requireRole(min: OrgRole, next = '/'): Promise<Session & { role: OrgRole }> {
  const s = await requireMember(next);
  if (!s.atLeast(min)) redirect('/no-access');
  return s;
}

export async function requirePerm(perm: Permission, next = '/'): Promise<Session & { role: OrgRole }> {
  const s = await requireMember(next);
  if (!s.can(perm)) redirect('/no-access');
  return s;
}
