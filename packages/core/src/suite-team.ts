import 'server-only';
import { createHmac } from 'node:crypto';
import { supabaseAdmin, hasServiceRole } from './supabase/admin';
import { SUITE_APPS, partnerSecret, ssoReady, type SuiteApp } from './suite';
import type { OrgRole } from './types';

/**
 * Northem teams in every app, kept in step with the portal.
 *
 * Signing in through the portal (suite.ts) puts a person in their company's
 * workspace in an app the first time they open it. This file does the rest,
 * server to server, so the team in each app is the team on the portal even
 * for people who never opened it:
 *
 *   status  which workspace in the app is the org's, who is in it (and who
 *           there is not on the portal yet), and which of the asking admin's
 *           own workspaces could be connected instead of starting fresh.
 *   link    connect an existing workspace (a team that was in the app before
 *           the portal, like Northem's own) to the org.
 *   sync    everyone active on the portal team is in the workspace with the
 *           role the portal gives them; people taken off are taken out.
 *
 * Each app serves POST /api/northem/team. The body is signed with the app's
 * suite secret under its own label, "<aud>-team-v1", so a team call can never
 * pass as a sign-in or a read token:
 *
 *   X-Northem-Signature: t=<unix seconds>,v1=base64url(HMAC-SHA256(key, "<t>.<body>"))
 *   key = HMAC-SHA256(secret, "<aud>-team-v1")
 *
 * See SUITE.md ("Teams").
 */

export type TeamApp = Extract<SuiteApp, 'screenplay_studio' | 'graphite' | 'cinderra' | 'philia'>;
export const TEAM_APPS: TeamApp[] = ['screenplay_studio', 'philia', 'graphite', 'cinderra'];

export interface TeamOrg { id: string; slug: string; name: string; logo_url?: string; accent?: string }
export interface TeamMemberIn { sub: string; role: OrgRole; name?: string; email?: string; email_verified?: boolean; avatar_url?: string }
export interface TeamActor { sub: string; email?: string; email_verified?: boolean; name?: string }

export interface TeamWorkspace { id: string; name: string; url: string }
export interface TeamPerson { name: string; email?: string; role: string; portal_id: string | null }
export interface TeamStatus {
  workspace: TeamWorkspace | null;
  people: TeamPerson[];
  candidates: { id: string; name: string; members: number }[];
  /** Philia: the latest announcements. */
  recent?: { id: string; text: string; at: string; author: string | null; url: string }[];
}
export interface TeamSyncResult { workspace: TeamWorkspace | null; added: number; updated: number; removed: number }

export class TeamCallError extends Error {}

export function teamReady(app: TeamApp): boolean {
  return ssoReady(SUITE_APPS[app]);
}

/** The signature header for `body`, as the app checks it. Exported for tests. */
export function signTeamBody(app: TeamApp, body: string, now = Math.floor(Date.now() / 1000)): string {
  const info = SUITE_APPS[app];
  const secret = partnerSecret(info);
  if (!secret) throw new TeamCallError(`${info.secretEnv} is not set`);
  const key = createHmac('sha256', secret).update(`${info.aud}-team-v1`).digest();
  return `t=${now},v1=${createHmac('sha256', key).update(`${now}.${body}`).digest('base64url')}`;
}

async function call<T>(app: TeamApp, payload: Record<string, unknown>): Promise<T> {
  if (!teamReady(app)) throw new TeamCallError(`${SUITE_APPS[app].name} is not connected to the portal yet.`);
  const body = JSON.stringify(payload);
  let res: Response;
  try {
    res = await fetch(`${SUITE_APPS[app].url()}/api/northem/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Northem-Signature': signTeamBody(app, body) },
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new TeamCallError(`${SUITE_APPS[app].name} could not be reached.`);
  }
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new TeamCallError(json.error || `${SUITE_APPS[app].name} answered ${res.status}.`);
  return json;
}

const orgOf = (o: { id: string; slug: string; name: string; branding?: { logo_url?: string; accent?: string } }): TeamOrg => ({
  id: o.id, slug: o.slug, name: o.name, logo_url: o.branding?.logo_url, accent: o.branding?.accent,
});

export function teamStatus(app: TeamApp, org: Parameters<typeof orgOf>[0], actor?: TeamActor) {
  return call<TeamStatus>(app, { action: 'status', org: orgOf(org), actor });
}

export async function linkTeam(app: TeamApp, org: Parameters<typeof orgOf>[0], actor: TeamActor, workspaceId: string) {
  const r = await call<{ workspace: TeamWorkspace }>(app, { action: 'link', org: orgOf(org), actor, workspace_id: workspaceId });
  await remember(org.id, app, r.workspace);
  return r;
}

/** Everyone active on the org, with what each app needs to find or make their account. */
export async function roster(orgId: string): Promise<TeamMemberIn[]> {
  const db = supabaseAdmin();
  const { data } = await db.from('org_members').select('user_id, role').eq('org_id', orgId).eq('status', 'active');
  const rows = (data ?? []) as { user_id: string; role: OrgRole }[];
  const { data: profiles } = rows.length
    ? await db.from('profiles').select('id, display_name, avatar_url').in('id', rows.map((r) => r.user_id))
    : { data: [] };
  const byId = new Map(((profiles ?? []) as { id: string; display_name: string | null; avatar_url: string | null }[]).map((p) => [p.id, p]));
  return Promise.all(rows.map(async (r) => {
    const { data: u } = await db.auth.admin.getUserById(r.user_id);
    const email = u.user?.email ?? undefined;
    const p = byId.get(r.user_id);
    return {
      sub: r.user_id, role: r.role,
      name: p?.display_name || email?.split('@')[0] || undefined,
      email, email_verified: Boolean(u.user?.email_confirmed_at),
      avatar_url: p?.avatar_url && /^https:\/\//.test(p.avatar_url) ? p.avatar_url : undefined,
    };
  }));
}

/** Keep the app's workspace address on org_apps, so the portal can link to it. */
async function remember(orgId: string, app: TeamApp, ws: TeamWorkspace | null) {
  if (!ws) return;
  await supabaseAdmin().from('org_apps')
    .upsert({ org_id: orgId, app, external_id: ws.id, external_url: ws.url }, { onConflict: 'org_id,app' })
    .then(() => undefined, () => undefined);
}

/**
 * Bring one app's workspace in line with the portal team. With `create`, an
 * org with no workspace there gets one now; without it, only an already
 * connected workspace is touched (so an admin can still connect an existing
 * team first).
 */
export async function syncTeam(app: TeamApp, org: Parameters<typeof orgOf>[0], opts: { create?: boolean; members?: TeamMemberIn[] } = {}) {
  const members = opts.members ?? await roster(org.id);
  const r = await call<TeamSyncResult>(app, { action: 'sync', org: orgOf(org), create: Boolean(opts.create), members });
  await remember(org.id, app, r.workspace);
  return r;
}

/**
 * Sync every app the org has on and connected. Runs after someone joins,
 * leaves or changes role, and nightly. Never throws: a slow app must not
 * break the admin's save. Returns what happened per app.
 */
export async function syncOrgEverywhere(orgId: string): Promise<Partial<Record<TeamApp, TeamSyncResult | { error: string }>>> {
  if (!hasServiceRole()) return {};
  const db = supabaseAdmin();
  const [{ data: org }, { data: apps }] = await Promise.all([
    db.from('orgs').select('id, slug, name, branding').eq('id', orgId).maybeSingle(),
    db.from('org_apps').select('app, enabled, external_id').eq('org_id', orgId),
  ]);
  if (!org) return {};
  const state = new Map(((apps ?? []) as { app: TeamApp; enabled: boolean; external_id: string | null }[]).map((a) => [a.app, a]));
  const members = await roster(orgId);
  const out: Partial<Record<TeamApp, TeamSyncResult | { error: string }>> = {};
  await Promise.all(TEAM_APPS.map(async (app) => {
    const s = state.get(app);
    // Switched off or not set up. An app nobody has opened yet answers with
    // no workspace (create is off), so this never makes one on its own.
    if ((s && !s.enabled) || !teamReady(app)) return;
    try { out[app] = await syncTeam(app, org as TeamOrg, { members }); }
    catch (e) { out[app] = { error: e instanceof Error ? e.message : 'failed' }; }
  }));
  return out;
}

/** Cinderra's board role for a portal role (same rule as its lib/suite.js). */
export function cinderraRoleFor(role: OrgRole): 'editor' | 'viewer' {
  return ['owner', 'admin', 'producer', 'crew'].includes(role) ? 'editor' : 'viewer';
}

/**
 * A one-load URL that shows the company's Cinderra home board in an iframe,
 * signed in as this person, through Cinderra's partner API (the same one
 * Screenplay Studio embeds boards with). Makes the home board on first use.
 */
export async function cinderraHomeEmbed(org: TeamOrg, person: { id: string; name: string; avatar_url?: string | null; role: OrgRole }, origin: string) {
  const app = SUITE_APPS.cinderra;
  if (!ssoReady(app)) return null;
  const headers = { Authorization: `Bearer ${partnerSecret(app)}`, 'X-Partner': 'northem', 'Content-Type': 'application/json' };
  const post = async <T,>(path: string, body: unknown): Promise<T> => {
    const res = await fetch(`${app.url()}/api/partner/v1/${path}`, { method: 'POST', headers, body: JSON.stringify(body), cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    const json = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) throw new TeamCallError(json.error || `Cinderra answered ${res.status}.`);
    return json;
  };
  const { board } = await post<{ board: { id: string; title: string } }>('boards', {
    owner: { external_id: `org:${org.id}`, name: org.name, kind: 'workspace' }, title: org.name, icon: '🏢', ref: `org-home:${org.id}`,
  });
  const embed = await post<{ url: string }>('embed', {
    board_id: board.id, role: cinderraRoleFor(person.role), origin,
    user: { external_id: person.id, name: person.name, ...(person.avatar_url && /^https:\/\//.test(person.avatar_url) ? { avatar_url: person.avatar_url } : {}) },
  });
  return { board, url: embed.url };
}
