import type { Metadata } from 'next';
import { requireMember } from '@northem/core/session';
import { IntegrationError, suiteAvailable, sps } from '@northem/core/integrations';
import { suiteOpenHref } from '@northem/core/suite';
import { dateLabel } from '@northem/core/format';
import { Empty, Notice, PageHeader } from '@northem/ui/app';
import { LiveRefresh } from '@/live';

export const metadata: Metadata = { title: 'Scripts' };

/** Every script you can read in Screenplay Studio, your company's included, kept live. */
export default async function Scripts() {
  const s = await requireMember('/scripts');
  let body: React.ReactNode;
  try {
    const all = await sps.allScripts(s.userId);
    if (all === null) {
      body = suiteAvailable('screenplay_studio')
        ? <Empty title="Open Screenplay Studio once">Open it from <a href={suiteOpenHref('screenplay_studio', '/dashboard')}>Apps</a>. After that, every script you can read there shows up here, live.</Empty>
        : <Empty title="Connect Screenplay Studio">Add your token under <a href="/me#connections">My profile</a> to read scripts here.</Empty>;
    } else if (!all.some((x) => x.scripts.length)) {
      body = <Empty title="No scripts yet">Scripts in {s.org.name}&apos;s Screenplay Studio projects show up here as soon as they exist.</Empty>;
    } else {
      body = (
        <div className="stack" style={{ gap: 16 }}>
          {all.filter((x) => x.scripts.length).map(({ project, scripts }) => (
            <section key={project.id} className="card">
              <div className="card-head">
                <h2>{project.title}</h2>
                <a className="small muted" href={suiteOpenHref('screenplay_studio', `/projects/${project.id}`)} target="_blank" rel="noreferrer">Open in Screenplay Studio ↗</a>
              </div>
              <ul className="list">
                {scripts.map((sc) => (
                  <li key={sc.id}>
                    <span className="badge">{sc.revision_color ?? 'white'}</span>
                    <a className="grow" href={`/scripts/${sc.id}`} style={{ textDecoration: 'none' }}>
                      <strong>{sc.title}</strong>
                      <small>v{sc.version ?? 1}{sc.scenes ? ` · ${sc.scenes} scenes` : ''}{sc.updated_at ? ` · updated ${dateLabel(sc.updated_at)}` : ''}</small>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      );
    }
  } catch (e) {
    body = <Notice kind="bad">{e instanceof IntegrationError ? e.message : 'Screenplay Studio could not be reached right now.'}</Notice>;
  }
  return (
    <>
      <PageHeader title="Scripts" sub={`Everything ${s.org.name} is writing in Screenplay Studio that you can read. Open one to follow it live.`}
        actions={<LiveRefresh seconds={30} at={new Date().toISOString()} />} />
      {body}
    </>
  );
}
