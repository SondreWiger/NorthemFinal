import type { Metadata } from 'next';
import { requireMember } from '@northem/core/session';
import { IntegrationError, suiteAvailable, sps } from '@northem/core/integrations';
import { suiteOpenHref } from '@northem/core/suite';
import { Empty, Notice, PageHeader } from '@northem/ui/app';
import { LiveRefresh } from '@/live';

export const metadata: Metadata = { title: 'Script' };

interface El { type?: string; element_type?: string; content?: string; text?: string; omitted?: boolean }

const STYLE: Record<string, React.CSSProperties> = {
  scene_heading: { fontWeight: 700, textTransform: 'uppercase', marginTop: 24 },
  character: { marginLeft: '38%', textTransform: 'uppercase', marginTop: 12 },
  dialogue: { marginLeft: '22%', marginRight: '18%' },
  parenthetical: { marginLeft: '30%' },
  transition: { textAlign: 'right', textTransform: 'uppercase', marginTop: 12 },
};

/**
 * A Screenplay Studio script, read live: the page re-reads it every few
 * seconds while it's open, so you can follow a draft as it is written.
 */
export default async function Script(props: PageProps<'/scripts/[id]'>) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const s = await requireMember(`/scripts/${id}`);
  let title = 'Script';
  let content: React.ReactNode;
  try {
    const data = await sps.readScript(s.userId, id);
    if (data === null) {
      content = suiteAvailable('screenplay_studio')
        ? <Empty title="Open Screenplay Studio once">Open it from <a href={suiteOpenHref('screenplay_studio', '/dashboard')}>Apps</a> so it knows who you are, then scripts read here live.</Empty>
        : <Empty title="Connect Screenplay Studio">Add your token under <a href="/me#connections">My profile</a> to read scripts here.</Empty>;
    } else {
      const d = data as { title?: string; elements?: El[]; text?: string } | string;
      if (typeof d === 'object' && d.title) title = d.title;
      const els: El[] = typeof d === 'object' && Array.isArray(d.elements) ? d.elements : [];
      const text = typeof d === 'string' ? d : typeof d.text === 'string' ? d.text : null;
      content = (
        <div className="script">
          {els.length ? els.filter((e) => !e.omitted).map((e, i) => {
            const t = (e.type ?? e.element_type ?? 'action').toLowerCase();
            return <div key={i} style={STYLE[t] ?? { marginTop: 12 }}>{e.content ?? e.text ?? ''}</div>;
          }) : text ? <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>{text}</pre> : <Empty title="This script is empty so far" />}
        </div>
      );
    }
  } catch (e) {
    content = <Notice kind="bad">{e instanceof IntegrationError ? e.message : 'Could not load the script.'}</Notice>;
  }
  const back = typeof sp.project === 'string' ? `/projects/${sp.project}?tab=scripts` : '/scripts';
  return (
    <>
      <PageHeader crumbs={[{ href: back, label: typeof sp.project === 'string' ? 'Back to project' : 'Scripts' }]} title={title}
        sub="Read-only, and live: changes made in Screenplay Studio show up here as they happen."
        actions={<><LiveRefresh seconds={8} at={new Date().toISOString()} /><a className="btn btn-sm" href={suiteOpenHref('screenplay_studio', '/dashboard')}>Edit in Screenplay Studio</a></>} />
      {content}
    </>
  );
}
