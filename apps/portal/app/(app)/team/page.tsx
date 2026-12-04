import type { Metadata } from 'next';
import { requireMember } from '@northem/core/session';
import { env } from '@northem/core/env';
import { supabaseServer } from '@northem/core/supabase/server';
import { SUITE_APPS, suiteOpenHref } from '@northem/core/suite';
import { TEAM_APPS, TeamCallError, cinderraHomeEmbed, teamReady, teamStatus, type TeamApp, type TeamStatus } from '@northem/core/suite-team';
import { graphite, IntegrationError } from '@northem/core/integrations';
import { dateLabel } from '@northem/core/format';
import { Empty, Notice, PageHeader, Submit } from '@northem/ui/app';
import { LiveRefresh } from '@/live';
import { connectExistingTeam, syncAppTeam } from '@/suite-actions';

export const metadata: Metadata = { title: 'Team' };

const WORD: Record<TeamApp, string> = { screenplay_studio: 'company', graphite: 'workspace', cinderra: 'board', philia: 'workspace' };

type Row = { app: TeamApp; status: TeamStatus | null; error: string | null };

/** Graphite's top-level pages for the company workspace, read as this person. */
async function wikiPages(userId: string, workspaceId: string) {
  try {
    const r = await graphite.pages(userId, workspaceId);
    const pages = r && typeof r === 'object' && Array.isArray((r as { pages?: unknown[] }).pages) ? (r as { pages: { id: string; title: string; icon: string | null; type: string }[] }).pages : null;
    return pages;
  } catch (e) {
    return e instanceof IntegrationError ? e.message : null;
  }
}

/**
 * The team in every app, in one place: which workspace in each app is the
 * company's, who is in it, and what is happening there, kept live. Admins
 * connect a team that was already in an app, or start one, and sync people.
 */
export default async function Team(props: PageProps<'/team'>) {
  const s = await requireMember('/team');
  const sp = await props.searchParams;
  const admin = s.atLeast('admin');
  const db = await supabaseServer();
  const [{ data: apps }, { data: who }] = await Promise.all([
    db.from('org_apps').select('app, enabled').eq('org_id', s.org.id),
    admin ? db.auth.getUser() : Promise.resolve({ data: { user: null } }),
  ]);
  const off = new Set(((apps ?? []) as { app: string; enabled: boolean }[]).filter((a) => !a.enabled).map((a) => a.app));
  const actor = admin ? { sub: s.userId, name: s.profile.display_name || undefined, email: s.email || undefined, email_verified: Boolean(who.user?.email_confirmed_at) } : undefined;

  const rows: Row[] = await Promise.all(TEAM_APPS.filter((a) => !off.has(a) && teamReady(a)).map(async (app) => {
    try { return { app, status: await teamStatus(app, s.org, actor), error: null }; }
    catch (e) { return { app, status: null, error: e instanceof TeamCallError ? e.message : 'Could not be reached.' }; }
  }));
  const notReady = TEAM_APPS.filter((a) => !off.has(a) && !teamReady(a));

  const graphiteWs = rows.find((r) => r.app === 'graphite')?.status?.workspace;
  const cinderraWs = rows.find((r) => r.app === 'cinderra')?.status?.workspace;
  const [pages, board] = await Promise.all([
    graphiteWs ? wikiPages(s.userId, graphiteWs.id) : Promise.resolve(null),
    cinderraWs ? cinderraHomeEmbed(s.org, { id: s.userId, name: s.profile.display_name || s.email.split('@')[0] || 'Member', avatar_url: s.profile.avatar_url, role: s.role }, env.portalUrl.replace(/\/$/, ''))
      .catch(() => null) : Promise.resolve(null),
  ]);

  return (
    <>
      <PageHeader title="Team" sub={`${s.org.name} in every app: the same people, the same roles, one account. Changes here reach every app.`}
        actions={<LiveRefresh seconds={60} at={new Date().toISOString()} />} />
      {typeof sp.msg === 'string' ? <Notice kind={/fail|could not|only|already|not /i.test(sp.msg) ? 'bad' : 'ok'}>{sp.msg}</Notice> : null}

      <div className="grid-auto" style={{ marginBottom: 24 }}>
        {rows.map(({ app, status, error }) => {
          const info = SUITE_APPS[app];
          const ws = status?.workspace;
          const outsiders = status?.people.filter((p) => !p.portal_id) ?? [];
          const linked = status?.people.filter((p) => p.portal_id).length ?? 0;
          return (
            <section key={app} className="card stack" style={{ borderTop: `3px solid ${info.accent}` }}>
              <div className="card-head" style={{ marginBottom: 0 }}>
                <h2 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span aria-hidden style={{ color: info.accent }}>{info.glyph}</span>{info.name}</h2>
                {error ? <span className="badge">Unreachable</span> : ws ? <span className="badge badge-ok">Connected</span> : <span className="badge">Not set up</span>}
              </div>
              {error ? <p className="muted small" style={{ margin: 0 }}>{error}</p> : ws ? (
                <>
                  <p style={{ margin: 0 }}>The {WORD[app]} <a href={suiteOpenHref(app, new URL(ws.url).pathname)}><strong>{ws.name}</strong></a></p>
                  <p className="muted small" style={{ margin: 0 }}>{linked} from the portal{outsiders.length ? `, ${outsiders.length} only in ${info.name}` : ''}.</p>
                  {outsiders.length ? (
                    <details>
                      <summary className="small">Not on the portal yet</summary>
                      <ul className="list">
                        {outsiders.slice(0, 40).map((p, i) => (
                          <li key={i}>
                            <span className="grow">{p.name}<small>{p.role}{p.email ? ` · ${p.email}` : ''}</small></span>
                            {admin && p.email ? <a className="btn btn-sm btn-ghost" href={`${env.adminUrl}/team?invite=${encodeURIComponent(p.email)}`}>Invite</a> : null}
                          </li>
                        ))}
                      </ul>
                      <p className="small faint">Invite them with the same address and their {info.name} account joins the portal team.</p>
                    </details>
                  ) : null}
                  {admin ? (
                    <form action={syncAppTeam}><input type="hidden" name="app" value={app} /><Submit className="btn btn-sm" pendingText="Syncing…">Sync people now</Submit></form>
                  ) : null}
                </>
              ) : (
                <>
                  <p className="muted small" style={{ margin: 0 }}>{s.org.name} has no {WORD[app]} in {info.name} yet.</p>
                  {admin && status?.candidates.length ? (
                    <form action={connectExistingTeam} className="stack" style={{ gap: 8 }}>
                      <input type="hidden" name="app" value={app} />
                      <div className="field"><label>Connect one you already run</label>
                        <select name="workspace_id" required>
                          {status.candidates.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.members} {c.members === 1 ? 'person' : 'people'})</option>)}
                        </select>
                        <small>It keeps everything in it. Everyone on the portal team is added with their portal role.</small>
                      </div>
                      <Submit className="btn btn-sm btn-primary" pendingText="Connecting…">Connect it</Submit>
                    </form>
                  ) : null}
                  {admin ? (
                    <form action={syncAppTeam}><input type="hidden" name="app" value={app} /><input type="hidden" name="create" value="1" />
                      <Submit className="btn btn-sm" pendingText="Setting up…">{status?.candidates.length ? 'Or start a new one' : `Start the ${WORD[app]} and add everyone`}</Submit>
                    </form>
                  ) : <p className="muted small" style={{ margin: 0 }}>It is made the first time someone opens {info.name} from Apps.</p>}
                </>
              )}
            </section>
          );
        })}
        {notReady.map((app) => (
          <section key={app} className="card stack" style={{ opacity: 0.6 }}>
            <div className="card-head" style={{ marginBottom: 0 }}><h2>{SUITE_APPS[app].name}</h2><span className="badge">Link only</span></div>
            <p className="muted small" style={{ margin: 0 }}>Not connected to the portal on this server yet ({SUITE_APPS[app].secretEnv}).</p>
          </section>
        ))}
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h2>Scripts</h2><a className="small muted" href={suiteOpenHref('screenplay_studio', '/dashboard')}>Screenplay Studio ↗</a></div>
          <p className="muted small">The team writes, breaks down and schedules in Screenplay Studio. Each project here links its scripts under the Scripts tab.</p>
          <a className="btn btn-sm" href={suiteOpenHref('screenplay_studio', '/dashboard')}>Open Screenplay Studio</a>
        </section>

        {rows.find((r) => r.app === 'philia')?.status?.workspace ? (
          <section className="card">
            <div className="card-head"><h2>Announcements</h2><a className="small muted" href={suiteOpenHref('philia', new URL(rows.find((r) => r.app === 'philia')!.status!.workspace!.url).pathname)}>Open Philia ↗</a></div>
            {rows.find((r) => r.app === 'philia')!.status!.recent?.length ? (
              <ul className="list">
                {rows.find((r) => r.app === 'philia')!.status!.recent!.map((m) => (
                  <li key={m.id}><span className="grow">{m.text}<small>{m.author ?? 'Someone'} · {dateLabel(m.at)}</small></span></li>
                ))}
              </ul>
            ) : <Empty title="No announcements yet" />}
          </section>
        ) : null}

        {graphiteWs ? (
          <section className="card">
            <div className="card-head"><h2>Wiki</h2><a className="small muted" href={suiteOpenHref('graphite', '/w')}>Open Graphite ↗</a></div>
            {Array.isArray(pages) ? (pages.length ? (
              <ul className="list">
                {pages.slice(0, 12).map((p) => (
                  <li key={p.id}><a className="grow" href={suiteOpenHref('graphite', `/w/${p.id}`)} style={{ textDecoration: 'none' }}>{p.icon ? `${p.icon} ` : ''}<strong>{p.title || 'Untitled'}</strong><small>{p.type === 'database' ? 'Database' : 'Page'}</small></a></li>
                ))}
              </ul>
            ) : <Empty title="No pages yet" />) : <p className="muted small">{typeof pages === 'string' ? pages : 'Open Graphite from Apps once to see the wiki here.'}</p>}
          </section>
        ) : null}
      </div>

      {board ? (
        <section className="card" style={{ marginTop: 16 }}>
          <div className="card-head"><h2>{board.board.title}: company board</h2><a className="small muted" href={suiteOpenHref('cinderra', `/board/${board.board.id}`)}>Open Cinderra ↗</a></div>
          <iframe src={board.url} title={`${s.org.name} board in Cinderra`} style={{ width: '100%', height: 560, border: 0, borderRadius: 8, background: 'var(--panel-2)' }} allow="clipboard-write" />
        </section>
      ) : null}
    </>
  );
}
