import type { Metadata } from 'next';
import { requireMember } from '@northem/core/session';
import { env } from '@northem/core/env';
import { supabaseServer } from '@northem/core/supabase/server';
import { SUITE_APPS, SUITE_ORDER, ssoReady, suiteOpenHref, type SuiteApp } from '@northem/core/suite';
import { PageHeader } from '@northem/ui/app';
import { setAppEnabled } from '@/suite-actions';

export const metadata: Metadata = { title: 'Apps' };

// Where to land in each app when opened from here.
const LANDING: Partial<Record<SuiteApp, string>> = {
  screenplay_studio: '/dashboard',
  graphite: '/w',
  cinderra: '/boards',
  philia: '/channels/@me',
  castingcall: '/dashboard',
};

export default async function Apps(props: PageProps<'/apps'>) {
  const s = await requireMember('/apps');
  const sp = await props.searchParams;
  const db = await supabaseServer();
  const [{ data: rows }, { data: links }] = await Promise.all([
    db.from('org_apps').select('app, enabled, external_url').eq('org_id', s.org.id),
    db.from('suite_links').select('app, last_at').eq('user_id', s.userId),
  ]);
  const state = new Map(((rows ?? []) as { app: SuiteApp; enabled: boolean; external_url: string | null }[]).map((r) => [r.app, r]));
  const used = new Map(((links ?? []) as { app: SuiteApp; last_at: string }[]).map((r) => [r.app, r.last_at]));
  const admin = s.atLeast('admin');

  return (
    <>
      <PageHeader title="Apps" sub={`Everything ${s.org.name} works in. One account opens all of them, already in your company's workspace.`}
        actions={<a className="btn" href={`${env.siteUrl.replace(/\/$/, '')}/pro`}>Northem Pro</a>} />

      {sp.welcome ? (
        <div className="notice notice-ok" style={{ marginBottom: 20 }}>
          {s.org.name} is set up. Open any app below and your company&apos;s workspace is made the first time. Next, <a href={`${env.adminUrl}/team`}>invite your team</a>: they get every app with the same account.
        </div>
      ) : null}

      <div className="grid-auto" style={{ marginBottom: 24 }}>
        {SUITE_ORDER.map((id) => {
          const app = SUITE_APPS[id];
          const on = state.get(id)?.enabled ?? true;
          const ready = ssoReady(app);
          const last = used.get(id);
          return (
            <section key={id} className="card stack" style={{ borderTop: `3px solid ${app.accent}`, opacity: on ? 1 : 0.6 }}>
              <div className="card-head" style={{ marginBottom: 0 }}>
                <h2 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span aria-hidden style={{ color: app.accent }}>{app.glyph}</span>{app.name}</h2>
                {!on ? <span className="badge">Off</span> : ready ? <span className="badge badge-ok">Connected</span> : <span className="badge">Link only</span>}
              </div>
              <p className="muted" style={{ margin: 0 }}>{app.blurb}</p>
              <p className="muted small" style={{ margin: 0 }}>
                {last ? `You last opened it ${new Date(last).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}.` : ready ? 'Opens signed in, in your company workspace.' : 'Sign in there with your own account.'}
              </p>
              <div className="row">
                {on ? <a className="btn btn-primary" href={suiteOpenHref(id, LANDING[id])}>Open {app.name}</a> : <span className="muted small">Switched off by an admin.</span>}
                {admin ? (
                  <form action={setAppEnabled}>
                    <input type="hidden" name="app" value={id} />
                    <input type="hidden" name="enabled" value={on ? 'false' : 'true'} />
                    <button className="btn btn-ghost btn-sm">{on ? 'Turn off' : 'Turn on'}</button>
                  </form>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>

      <section className="card">
        <div className="card-head"><h2>How they fit together</h2></div>
        <ul className="list">
          <li><strong>One account.</strong> <span className="muted">Signing in here signs you in everywhere. Joining, leaving or changing role here reaches every app straight away (see <a href="/team">Team</a>).</span></li>
          <li><strong>One company.</strong> <span className="muted">Each app keeps one workspace for {s.org.name}: a company in Screenplay Studio, a workspace in Graphite and Cinderra, and an intranet in Philia. Your role here decides what you can do there.</span></li>
          <li><strong>Nothing twice.</strong> <span className="muted">The portal keeps projects, people, gear and documents. Chat is Philia, scripts are Screenplay Studio, casting is the casting app: the portal links straight into them instead of keeping copies.</span></li>
          <li><strong>Projects link everything.</strong> <span className="muted">A project here links its script and schedule, its wiki pages, its boards and its chat channel, so the people on it find them all in one place.</span></li>
          <li><strong>Northem Pro</strong> <span className="muted">unlocks Pro in every app at once.</span></li>
        </ul>
      </section>
    </>
  );
}
