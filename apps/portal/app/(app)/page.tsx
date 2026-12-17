import { Suspense } from 'react';
import { requireMember } from '@northem/core/session';
import { env } from '@northem/core/env';
import { supabaseServer } from '@northem/core/supabase/server';
import { KIND_LABEL, STATUS_LABEL, timeAgo } from '@northem/core/format';
import { PROJECT_ROLE_LABEL } from '@northem/core/roles';
import type { Notification } from '@northem/core/types';
import { SUITE_APPS, SUITE_ORDER, suiteOpenHref, type SuiteApp } from '@northem/core/suite';
import { getCasting, roleCount } from '@northem/core/casting';
import { Poster } from '@northem/ui/poster';
import { Empty, PageHeader } from '@northem/ui/app';
import { myProjects, unreadCounts } from '@/data';

const LANDING: Partial<Record<SuiteApp, string>> = { screenplay_studio: '/dashboard', graphite: '/w', cinderra: '/boards', philia: '/channels/@me', castingcall: '/dashboard' };

function greeting() {
  const h = Number(new Date().toLocaleString('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Europe/Oslo' }));
  return h < 5 ? 'Still up' : h < 11 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default async function Home() {
  const s = await requireMember('/');
  const db = await supabaseServer();
  // Casting comes from another app: it streams in on its own (below) so the
  // page never waits on it.
  const [{ mine, all, roles }, counts, { data: notes }] = await Promise.all([
    myProjects(s.org.id, s.userId), unreadCounts(),
    db.from('notifications').select('*').order('created_at', { ascending: false }).limit(6),
  ]);
  const apps = SUITE_ORDER.filter((id) => id !== 'castingcall' || s.atLeast('producer'));
  const active = all.filter((p) => ['pre_production', 'production', 'post_production', 'building', 'beta'].includes(p.status));
  const first = (s.profile.display_name || '').split(' ')[0];

  return (
    <>
      <PageHeader title={`${greeting()}${first ? `, ${first}` : ''}.`} sub={`${active.length} project${active.length === 1 ? '' : 's'} in motion across ${s.org.name}.`}
        actions={s.can('projects.create') ? <a className="btn btn-primary" href={`${env.adminUrl}/projects/new`}>New project</a> : null} />

      {!s.profile.onboarded_at ? (
        <div className="notice" style={{ marginBottom: 20 }}>Your profile is empty. <a href="/me">Add a photo and a line about you</a> so people know who they&apos;re working with.</div>
      ) : null}

      <div className="grid-3" style={{ marginBottom: 20 }}>
        <div className="card stat"><strong>{mine.length}</strong><span>your projects</span></div>
        <Suspense fallback={<div className="card stat"><strong className="faint">·</strong><span>open roles in casting</span></div>}><CastingStat /></Suspense>
        <a className="card stat" href="/notifications" style={{ textDecoration: 'none' }}><strong>{counts.notifications}</strong><span>new notifications</span></a>
      </div>

      <section className="card" style={{ marginBottom: 20 }}>
        <div className="card-head"><h2>Your apps</h2><a className="small muted" href="/apps">All apps →</a></div>
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          {apps.map((id) => (
            <a key={id} className="btn" href={suiteOpenHref(id, LANDING[id])} style={{ borderLeft: `3px solid ${SUITE_APPS[id].accent}` }}>
              <span aria-hidden style={{ color: SUITE_APPS[id].accent }}>{SUITE_APPS[id].glyph}</span> {SUITE_APPS[id].name}
            </a>
          ))}
        </div>
        <p className="small muted" style={{ marginBottom: 0 }}>Chat is in Philia, scripts in Screenplay Studio, the wiki in Graphite, boards in Cinderra and casting in the casting app. One account opens all of them.</p>
      </section>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h2>Your projects</h2><a className="small muted" href="/projects">All projects →</a></div>
          {mine.length ? (
            <div className="stack">
              {mine.slice(0, 6).map((p) => (
                <a key={p.id} href={`/projects/${p.id}`} className="proj-card">
                  <Poster title={p.title} seed={p.id} kind={p.kind} src={p.poster_url} />
                  <span style={{ minWidth: 0 }}>
                    <strong>{p.title}</strong>
                    <small>{KIND_LABEL[p.kind]} · {STATUS_LABEL[p.status]} · you&apos;re {PROJECT_ROLE_LABEL[roles.get(p.id)!.role].toLowerCase()}</small>
                  </span>
                </a>
              ))}
            </div>
          ) : <Empty title="No projects yet">When someone adds you to a project it shows up here.</Empty>}
        </section>

        <div className="stack" style={{ gap: 16 }}>
          <Suspense fallback={<section className="card"><div className="card-head"><h2>Now casting</h2></div><p className="small faint" style={{ margin: 0 }}>Loading…</p></section>}>
            <CastingCard producer={s.atLeast('producer')} />
          </Suspense>

          <section className="card">
            <div className="card-head"><h2>Notifications</h2><a className="small muted" href="/notifications">All →</a></div>
            {(notes as Notification[] | null)?.length ? (
              <ul className="list">
                {(notes as Notification[]).map((n) => (
                  <li key={n.id}>
                    {!n.read_at ? <span className="dot" aria-label="New" /> : null}
                    <a className="grow" href={n.href ?? (n.data.project_id ? `/projects/${n.data.project_id}` : '/notifications')} style={{ textDecoration: 'none' }}>
                      <strong className="small">{n.title}</strong>{n.body ? <small>{n.body}</small> : null}
                    </a>
                    <small className="faint">{timeAgo(n.created_at)}</small>
                  </li>
                ))}
              </ul>
            ) : <Empty title="Nothing new" />}
          </section>
        </div>
      </div>
    </>
  );
}

async function CastingStat() {
  const casting = await getCasting();
  return <a className="card stat" href={casting.casting_url} style={{ textDecoration: 'none' }}><strong>{roleCount(casting)}</strong><span>open roles in casting</span></a>;
}

async function CastingCard({ producer }: { producer: boolean }) {
  const casting = await getCasting();
  return (
    <section className="card">
      <div className="card-head"><h2>Now casting</h2><a className="small muted" href={casting.casting_url}>Casting page ↗</a></div>
      {casting.productions.length ? (
        <ul className="list">
          {casting.productions.slice(0, 5).map((p) => (
            <li key={p.id}>
              <a className="grow" href={producer ? suiteOpenHref('castingcall', '/dashboard') : p.url} style={{ textDecoration: 'none' }}>
                <strong className="small">{p.name}</strong>
                <small>{p.roles.map((r) => r.title).join(', ') || 'No open roles'}</small>
              </a>
              <span className="badge">{p.roles.length} open</span>
            </li>
          ))}
        </ul>
      ) : <Empty title="Nothing being cast">Open calls show up here as soon as they are posted in the casting app.</Empty>}
    </section>
  );
}
